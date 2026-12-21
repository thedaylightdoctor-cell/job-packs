import { supabase } from './supabase';
import type { InstallerFeedback, Job, Pack, Photo, Profile, Status } from './types';

// Rows as they are stored online (see supabase/schema.sql).
export type JobRow = { id: string; data: Job; updated: number; deleted: boolean; updated_at: string };
export type PackRow = {
  id: string;
  pack: Job;
  status: Status;
  assigned: string[];
  updated: number;
  deleted: boolean;
  installer_notes: string;
  installer_photos: Photo[];
  installer_updated: number;
  completed_at: string | null;
  completed_by: string | null;
  updated_at: string;
};

/** Every photo attached to a job, in one list. */
export function allPhotos(j: Job): Photo[] {
  return [...j.photos, ...j.windows.flatMap((w) => w.photos), ...(j.fromInstallers?.photos ?? [])];
}

/** Online copies keep the photo's path but never this device's file address. */
const bare = (list: Photo[]): Photo[] => list.filter((p) => p.path).map((p) => ({ ...p, uri: '' }));

export function jobForUpload(j: Job): Job {
  const c: Job = JSON.parse(JSON.stringify(j));
  c.photos = bare(c.photos);
  c.windows.forEach((w) => { w.photos = bare(w.photos); });
  if (c.fromInstallers) c.fromInstallers.photos = bare(c.fromInstallers.photos);
  return c;
}

/** The installers' copy: the same job with every price, extra and quote note taken out. */
export function packForUpload(j: Job): Job {
  const c = jobForUpload(j);
  c.windows.forEach((w) => { w.prices = {}; });
  c.extras = [];
  c.installOverride = '';
  c.quoteNotes = '';
  c.quoteNo = '';
  c.revision = '';
  delete c.fromInstallers;
  return c;
}

/** Put this device's file addresses back onto photos that came from online. */
export function withLocalUris(incoming: Job, local: Job | undefined): Job {
  if (!local) return incoming;
  const uris = new Map(allPhotos(local).filter((p) => p.uri).map((p) => [p.id, p.uri]));
  const fix = (list: Photo[]) => list.map((p) => (p.uri ? p : { ...p, uri: uris.get(p.id) || '' }));
  incoming.photos = fix(incoming.photos);
  incoming.windows.forEach((w) => { w.photos = fix(w.photos); });
  if (incoming.fromInstallers) incoming.fromInstallers.photos = fix(incoming.fromInstallers.photos);
  return incoming;
}

export function fixPhotoList(list: Photo[], local: Photo[]): Photo[] {
  const uris = new Map(local.filter((p) => p.uri).map((p) => [p.id, p.uri]));
  return list.map((p) => (p.uri ? p : { ...p, uri: uris.get(p.id) || '' }));
}

/** Leave a minute of overlap so a change saved at the same moment is never missed. */
export const since = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - 60_000).toISOString() : '1970-01-01T00:00:00Z');

export async function fetchProfiles(): Promise<Profile[] | null> {
  const { data, error } = await supabase.from('profiles').select('id, name, role').order('name');
  return error ? null : (data as Profile[]);
}

export async function pullJobs(cursor: string | null): Promise<JobRow[]> {
  const out: JobRow[] = [];
  for (let page = 0; page < 50; page++) {
    const { data, error } = await supabase
      .from('jobs')
      .select('id, data, updated, deleted, updated_at')
      .gt('updated_at', since(cursor))
      .order('updated_at', { ascending: true })
      .range(page * 500, page * 500 + 499);
    if (error) throw error;
    out.push(...(data as JobRow[]));
    if (data.length < 500) break;
  }
  return out;
}

export async function pullPackFeedback(cursor: string | null) {
  const { data, error } = await supabase
    .from('job_packs')
    .select('id, installer_notes, installer_photos, installer_updated, completed_at, completed_by, updated_at')
    .gt('updated_at', since(cursor))
    .order('updated_at', { ascending: true })
    .limit(2000);
  if (error) throw error;
  return data as Pick<PackRow, 'id' | 'installer_notes' | 'installer_photos' | 'installer_updated' | 'completed_at' | 'completed_by' | 'updated_at'>[];
}

export async function pushJob(j: Job) {
  const now = j.updated;
  const r1 = await supabase.from('jobs').upsert({ id: j.id, data: jobForUpload(j), updated: now, deleted: false });
  if (r1.error) throw r1.error;
  const r2 = await supabase.from('job_packs').upsert({ id: j.id, pack: packForUpload(j), status: j.status, assigned: j.assigned ?? [], updated: now, deleted: false });
  if (r2.error) throw r2.error;
}

export async function pushDeletion(id: string) {
  const now = Date.now();
  const r1 = await supabase.from('jobs').upsert({ id, data: {}, updated: now, deleted: true });
  if (r1.error) throw r1.error;
  const r2 = await supabase.from('job_packs').upsert({ id, pack: {}, status: 'survey', assigned: [], updated: now, deleted: true });
  if (r2.error) throw r2.error;
  // Tidy up the job's photos online. Not essential, so errors are ignored.
  const { data } = await supabase.storage.from('photos').list(id, { limit: 1000 });
  if (data?.length) await supabase.storage.from('photos').remove(data.map((f) => `${id}/${f.name}`));
}

/** Installers: every job pack currently shared with them. */
export async function pullMyPacks(): Promise<PackRow[]> {
  const { data, error } = await supabase
    .from('job_packs')
    .select('id, pack, status, assigned, updated, deleted, installer_notes, installer_photos, installer_updated, completed_at, completed_by, updated_at')
    .eq('deleted', false)
    .in('status', ['booked', 'done']);
  if (error) throw error;
  return data as PackRow[];
}

export async function pushPack(p: Pack) {
  const { error } = await supabase.rpc('installer_update', {
    p_id: p.job.id,
    p_notes: p.notes,
    p_photos: bare(p.photos),
    p_complete: p.complete,
    p_updated: p.updated,
  });
  if (error) throw error;
}

export function feedbackFrom(
  row: Pick<PackRow, 'installer_notes' | 'installer_photos' | 'installer_updated' | 'completed_at' | 'completed_by'>,
  names: Map<string, string>,
): InstallerFeedback {
  return {
    notes: row.installer_notes || '',
    photos: (row.installer_photos || []).map((p) => ({ ...p, uri: '' })),
    completedAt: row.completed_at,
    completedBy: row.completed_by ? names.get(row.completed_by) || 'Installer' : '',
    updated: Number(row.installer_updated) || 0,
  };
}

export const isOffline = (e: unknown) => /network|fetch|timed? ?out|offline/i.test(String((e as Error)?.message ?? e));
