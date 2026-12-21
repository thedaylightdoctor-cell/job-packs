import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { PHOTO_BUCKET, supabase } from './supabase';
import type { Photo } from './types';

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const isWeb = Platform.OS === 'web';
const MAX_SIDE = 1600; // plenty for a job pack, and quick to send over 4G

function photoDir(): Directory {
  const d = new Directory(Paths.document, 'photos');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

/** Shrink big camera photos so they are quick to sync and do not fill the phone. */
async function shrink(uri: string, w: number, h: number): Promise<{ uri: string; width: number; height: number; base64?: string } | null> {
  try {
    const big = Math.max(w, h) > MAX_SIDE;
    const ctx = ImageManipulator.manipulate(uri);
    if (big) ctx.resize(w >= h ? { width: MAX_SIDE } : { height: MAX_SIDE });
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: isWeb });
    return { uri: out.uri, width: out.width, height: out.height, base64: out.base64 };
  } catch {
    return null;
  }
}

async function keep(asset: ImagePicker.ImagePickerAsset): Promise<Photo> {
  const id = uid();
  const src = asset.base64 && isWeb ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
  const small = await shrink(src, asset.width || 0, asset.height || 0);
  let uri = src;
  let width = asset.width || 4;
  let height = asset.height || 3;
  if (small) {
    width = small.width;
    height = small.height;
  }
  if (isWeb) {
    if (small?.base64) uri = `data:image/jpeg;base64,${small.base64}`;
    else if (small?.uri.startsWith('data:')) uri = small.uri;
  } else {
    // Copy out of the picker's temporary cache so the photo stays with the job.
    const dest = new File(photoDir(), `${id}.jpg`);
    if (small) await new File(small.uri).copy(dest);
    else if (asset.base64) dest.write(asset.base64, { encoding: 'base64' });
    else await new File(asset.uri).copy(dest);
    uri = dest.uri;
  }
  return { id, uri, width, height, caption: '' };
}

export type PickResult = { photos: Photo[]; error?: string };

export async function takePhoto(): Promise<PickResult> {
  if (!isWeb) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { photos: [], error: 'Camera access is off. Turn it on in Settings to take photos.' };
  }
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7, base64: isWeb });
  if (res.canceled) return { photos: [] };
  return { photos: await Promise.all(res.assets.map(keep)) };
}

export async function choosePhotos(): Promise<PickResult> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, base64: isWeb, allowsMultipleSelection: true, selectionLimit: 20 });
  if (res.canceled) return { photos: [] };
  return { photos: await Promise.all(res.assets.map(keep)) };
}

export function deletePhotoFiles(list: Photo[]) {
  if (isWeb) return;
  for (const p of list) {
    if (!p.uri || !p.uri.startsWith('file:')) continue;
    try {
      const f = new File(p.uri);
      if (f.exists) f.delete();
    } catch {
      // already gone
    }
  }
}

/** True when this device holds the photo itself (not just the online copy). */
export function hasLocal(p: Photo): boolean {
  if (!p.uri) return false;
  if (p.uri.startsWith('data:')) return true;
  if (isWeb) return false;
  try {
    return new File(p.uri).exists;
  } catch {
    return false;
  }
}

// ---------- Online copies ----------

const signed = new Map<string, { url: string; until: number }>();

/** A short-lived web address for a photo that is only stored online. */
export async function signedUrl(path: string): Promise<string | null> {
  const hit = signed.get(path);
  if (hit && hit.until > Date.now()) return hit.url;
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 60 * 60 * 6);
  if (error || !data) return null;
  signed.set(path, { url: data.signedUrl, until: Date.now() + 60 * 60 * 5 * 1000 });
  return data.signedUrl;
}

async function bodyFor(p: Photo): Promise<ArrayBuffer | Blob> {
  if (p.uri.startsWith('data:')) return (await fetch(p.uri)).blob();
  return new File(p.uri).arrayBuffer();
}

/** Upload one photo. Returns the online path, or null if it could not be sent (e.g. no signal). */
export async function uploadPhoto(jobId: string, p: Photo, allowOverwrite: boolean): Promise<string | null> {
  if (p.path) return p.path;
  if (!hasLocal(p)) return null;
  const path = `${jobId}/${p.id}.jpg`;
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, await bodyFor(p), { contentType: 'image/jpeg', upsert: allowOverwrite });
  if (error && !/exists|duplicate/i.test(error.message)) return null;
  return path;
}

/** Phones keep a copy of every synced photo so job packs open with no signal. */
export async function downloadPhoto(p: Photo): Promise<string | null> {
  if (isWeb || !p.path) return null;
  const url = await signedUrl(p.path);
  if (!url) return null;
  try {
    const dest = new File(photoDir(), `${p.id}.jpg`);
    if (dest.exists) return dest.uri;
    const f = await File.downloadFileAsync(url, dest);
    return f.uri;
  } catch {
    return null;
  }
}

function blobToDataUri(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
}

/** A data: URI so the photo can be embedded in a PDF. */
export async function photoDataUri(p: Photo): Promise<string | null> {
  if (p.uri.startsWith('data:')) return p.uri;
  if (hasLocal(p)) {
    try {
      const b64 = await new File(p.uri).base64();
      return `data:image/jpeg;base64,${b64}`;
    } catch {
      // fall through to the online copy
    }
  }
  if (!p.path) return null;
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).download(p.path);
  if (error || !data) return null;
  try {
    const uri = await blobToDataUri(data);
    return uri.replace(/^data:[^;]*;/, 'data:image/jpeg;');
  } catch {
    return null;
  }
}
