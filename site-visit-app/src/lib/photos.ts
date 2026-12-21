import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import type { Photo } from './types';

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const isWeb = Platform.OS === 'web';

function photoDir(): Directory {
  const d = new Directory(Paths.document, 'photos');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

async function keep(asset: ImagePicker.ImagePickerAsset): Promise<Photo> {
  const id = uid();
  let uri = asset.uri;
  if (isWeb) {
    if (asset.base64) uri = `data:image/jpeg;base64,${asset.base64}`;
  } else {
    // Copy out of the picker's temporary cache so the photo stays with the job.
    const dest = new File(photoDir(), `${id}.jpg`);
    if (asset.base64) dest.write(asset.base64, { encoding: 'base64' });
    else await new File(asset.uri).copy(dest);
    uri = dest.uri;
  }
  return { id, uri, width: asset.width || 4, height: asset.height || 3, caption: '' };
}

export type PickResult = { photos: Photo[]; error?: string };

export async function takePhoto(): Promise<PickResult> {
  if (!isWeb) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { photos: [], error: 'Camera access is off. Turn it on in Settings to take photos.' };
  }
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6, base64: true });
  if (res.canceled) return { photos: [] };
  return { photos: await Promise.all(res.assets.map(keep)) };
}

export async function choosePhotos(): Promise<PickResult> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true, allowsMultipleSelection: true, selectionLimit: 20 });
  if (res.canceled) return { photos: [] };
  return { photos: await Promise.all(res.assets.map(keep)) };
}

export function deletePhotoFiles(list: Photo[]) {
  if (isWeb) return;
  for (const p of list) {
    try {
      const f = new File(p.uri);
      if (f.exists) f.delete();
    } catch {
      // already gone
    }
  }
}

/** A data: URI so the photo can be embedded in a PDF. */
export async function photoDataUri(p: Photo): Promise<string | null> {
  if (p.uri.startsWith('data:')) return p.uri;
  try {
    const b64 = await new File(p.uri).base64();
    return `data:image/jpeg;base64,${b64}`;
  } catch {
    return null;
  }
}
