import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { deletePhotoFiles, downloadPhoto, hasLocal, isWeb, uploadPhoto } from './photos';
import {
  allPhotos, feedbackFrom, fetchProfiles, fixPhotoList, isOffline, pullJobs, pullMyPacks, pullPackFeedback,
  pushDeletion, pushJob, pushPack, withLocalUris,
} from './sync';
import { DEFAULT_SETTINGS, type Job, type Pack, type Photo, type Profile, type Settings, type WindowItem } from './types';

const JOBS_KEY = 'dd.jobs.v1';
const SETTINGS_KEY = 'dd.settings.v1';
const SEEDED_KEY = 'dd.seeded.v1';
const DIRTY_KEY = 'dd.dirty.v1'; // jobs changed here and not yet sent
const TOMBS_KEY = 'dd.tombs.v1'; // jobs deleted here and not yet sent
const CURSOR_KEY = 'dd.cursor.v1'; // how far we have fetched from online
const PACKS_KEY = 'dd.packs.v1'; // installers: their job packs
const PROFILES_KEY = 'dd.profiles.v1';
const FIRST_KEY = 'dd.firstsync.'; // + account id: send every job already on this device once
const SYNC_KEYS = [DIRTY_KEY, TOMBS_KEY, CURSOR_KEY, PACKS_KEY, PROFILES_KEY];

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function newWindow(): WindowItem {
  return {
    id: uid(), room: '', existingMake: 'VELUX', existingType: '', width: '', height: '', pitch: '',
    product: 'GGU', size: '', variant: '', flashing: '', adaptor: false, blind: '', trim: false,
    customerSupplied: false, combo: false, scaffold: false, notes: '', photos: [], prices: {},
  };
}

export function newJob(surveyor: string): Job {
  const t = today();
  return {
    id: uid(), created: Date.now(), updated: Date.now(), status: 'survey', quoteNo: '', revision: 'R00',
    visitDate: t, quoteDate: t, surveyor, installers: '', installDate: '',
    customer: { name: '', phone: '', email: '', address: '', postcode: '' },
    site: { property: '', roof: 'Profiled tile', pitch: '', storeys: '', access: 'Stairs', accessNotes: '', inside: 'Yes', scaffold: 'Not needed', parking: '', hazards: '', clearRooms: true },
    windows: [], extras: [], installOverride: '', quoteNotes: '', installerNotes: '', photos: [],
  };
}

function exampleJob(): Job {
  const j = newJob('Ian');
  j.example = true;
  j.quoteNo = 'TEST';
  j.customer = { name: 'Example customer (sample job)', phone: '07000 000000', email: '', address: '1 Sample Road, Waterlooville', postcode: 'PO7 0XX' };
  j.site = { ...j.site, property: 'Semi-detached, loft conversion', roof: 'Profiled tile', pitch: '40', storeys: '2', accessNotes: 'Narrow top landing, dust sheets on stairs', parking: 'Driveway, room for van' };
  const a = { ...newWindow(), room: 'Bedroom 2 (front)', existingType: 'GGL 4', width: '1140', height: '1180', pitch: '40', product: 'GGU', size: 'SK06', variant: '0070', flashing: 'EW SK06 1000', notes: 'Lining sound. Slight staining on lower reveal, customer aware.' };
  const b = { ...newWindow(), room: 'Landing', existingType: 'GGL 6', width: '550', height: '980', pitch: '40', product: 'GGU', size: 'CK04', variant: '0070', flashing: 'EW CK04 1000', blind: 'DKL CK04 1025SWL' };
  j.windows = [a, b];
  j.installerNotes = 'Customer works from home, please knock at the side door.';
  return j;
}

export type SyncState = {
  state: 'idle' | 'syncing' | 'offline' | 'error';
  last: number | null; // when the last sync finished
  pending: number; // changes on this device still to send
  message?: string;
};

export type User = { id: string; name: string; role: 'admin' | 'installer' };

type Ctx = {
  ready: boolean;
  user: User;
  jobs: Job[];
  packs: Pack[];
  profiles: Profile[];
  settings: Settings;
  sync: SyncState;
  syncNow: () => void;
  getJob: (id: string) => Job | undefined;
  createJob: () => Job;
  updateJob: (id: string, fn: (j: Job) => void) => void;
  deleteJob: (id: string) => void;
  duplicateJob: (id: string) => Job | undefined;
  saveSettings: (s: Settings) => void;
  addExample: () => Job;
  getPack: (id: string) => Pack | undefined;
  updatePack: (id: string, fn: (p: Pack) => void) => void;
  /** Forget everything synced on this device (used when signing out). */
  clearLocal: () => Promise<void>;
};
const StoreCtx = createContext<Ctx | null>(null);

const save = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {});
const load = async <T,>(key: string, d: T): Promise<T> => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : d;
  } catch {
    return d;
  }
};

/** Apply a change to the photos of one job wherever they sit, without counting it as an edit. */
function patchJobPhotos(j: Job, patch: Map<string, Partial<Photo>>): Job {
  const fix = (list: Photo[]) => list.map((p) => (patch.has(p.id) ? { ...p, ...patch.get(p.id) } : p));
  return {
    ...j,
    photos: fix(j.photos),
    windows: j.windows.map((w) => ({ ...w, photos: fix(w.photos) })),
    fromInstallers: j.fromInstallers ? { ...j.fromInstallers, photos: fix(j.fromInstallers.photos) } : undefined,
  };
}

export function StoreProvider({ user, children }: { user: User; children: React.ReactNode }) {
  const isAdmin = user.role === 'admin';
  const [ready, setReady] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [packs, setPacks] = useState<Pack[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [sync, setSync] = useState<SyncState>({ state: 'idle', last: null, pending: 0 });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Job[]>([]);
  const packsRef = useRef<Pack[]>([]);
  const profilesRef = useRef<Profile[]>([]);
  const dirty = useRef<Set<string>>(new Set());
  const tombs = useRef<Set<string>>(new Set());
  const cursor = useRef<{ jobs: string | null; packs: string | null }>({ jobs: null, packs: null });
  const running = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);

  const pendingCount = useCallback(
    () => (isAdmin ? dirty.current.size + tombs.current.size : packsRef.current.filter((p) => !p.synced).length),
    [isAdmin],
  );
  const saveQueues = useCallback(() => {
    save(DIRTY_KEY, [...dirty.current]);
    save(TOMBS_KEY, [...tombs.current]);
    setSync((s) => ({ ...s, pending: pendingCount() }));
  }, [pendingCount]);

  useEffect(() => {
    alive.current = true;
    (async () => {
      try {
        const [rawJobs, rawSettings, seeded] = await Promise.all([
          AsyncStorage.getItem(JOBS_KEY), AsyncStorage.getItem(SETTINGS_KEY), AsyncStorage.getItem(SEEDED_KEY),
        ]);
        let list: Job[] = rawJobs ? JSON.parse(rawJobs) : [];
        if (!list.length && !seeded && isAdmin) {
          list = [exampleJob()];
          AsyncStorage.setItem(JOBS_KEY, JSON.stringify(list)).catch(() => {});
          AsyncStorage.setItem(SEEDED_KEY, '1').catch(() => {});
        }
        dirty.current = new Set(await load<string[]>(DIRTY_KEY, []));
        tombs.current = new Set(await load<string[]>(TOMBS_KEY, []));
        cursor.current = await load(CURSOR_KEY, { jobs: null, packs: null });
        packsRef.current = await load<Pack[]>(PACKS_KEY, []);
        profilesRef.current = await load<Profile[]>(PROFILES_KEY, []);
        if (isAdmin && !(await AsyncStorage.getItem(FIRST_KEY + user.id))) {
          // First sign-in on this device: send the jobs already saved here.
          list.filter((j) => !j.example).forEach((j) => dirty.current.add(j.id));
          save(DIRTY_KEY, [...dirty.current]);
          AsyncStorage.setItem(FIRST_KEY + user.id, '1').catch(() => {});
        }
        latest.current = list;
        setJobs(list);
        setPacks(packsRef.current);
        setProfiles(profilesRef.current);
        setSync((s) => ({ ...s, pending: pendingCount() }));
        if (rawSettings) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) });
      } finally {
        setReady(true);
      }
    })();
    return () => { alive.current = false; };
  }, [isAdmin, user.id, pendingCount]);

  /** Save the job list here. Changes made by syncing are not edits, so they are not sent back. */
  const commit = useCallback((list: Job[]) => {
    latest.current = list;
    setJobs(list);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(JOBS_KEY, JSON.stringify(latest.current)).catch(() => {});
    }, 300);
  }, []);
  const commitPacks = useCallback((list: Pack[]) => {
    packsRef.current = list;
    setPacks(list);
    save(PACKS_KEY, list);
    setSync((s) => ({ ...s, pending: pendingCount() }));
  }, [pendingCount]);
  const patchPhotos = useCallback((jobId: string, patch: Map<string, Partial<Photo>>) => {
    if (!patch.size) return;
    commit(latest.current.map((j) => (j.id === jobId ? patchJobPhotos(j, patch) : j)));
  }, [commit]);

  // ---------------- Sync: Ian's devices ----------------
  const adminSync = useCallback(async () => {
    for (const id of [...tombs.current]) {
      await pushDeletion(id);
      tombs.current.delete(id);
      saveQueues();
    }

    const prof = await fetchProfiles();
    if (prof) {
      profilesRef.current = prof;
      setProfiles(prof);
      save(PROFILES_KEY, prof);
    }
    const names = new Map(profilesRef.current.map((p) => [p.id, p.name]));

    // Fetch what changed online.
    const rows = await pullJobs(cursor.current.jobs);
    const fb = await pullPackFeedback(cursor.current.packs);
    let list = latest.current.slice();
    for (const row of rows) {
      const i = list.findIndex((j) => j.id === row.id);
      const local = i >= 0 ? list[i] : undefined;
      if (tombs.current.has(row.id)) continue;
      if (row.deleted) {
        if (local && !(dirty.current.has(row.id) && local.updated > row.updated)) {
          deletePhotoFiles(allPhotos(local));
          list.splice(i, 1);
          dirty.current.delete(row.id);
        }
        continue;
      }
      if (!local || row.updated > local.updated) {
        const j = withLocalUris(row.data, local);
        if (local) list[i] = j;
        else list.unshift(j);
        dirty.current.delete(row.id);
      }
    }
    // What the installers sent back on their job packs.
    for (const row of fb) {
      const i = list.findIndex((j) => j.id === row.id);
      if (i < 0) continue;
      const job = list[i];
      const prev = job.fromInstallers;
      const next = feedbackFrom(row, names);
      if (!prev && !next.updated && !next.completedAt) continue;
      const changed = next.updated > (prev?.updated ?? 0) || !!next.completedAt !== !!prev?.completedAt;
      if (!changed) continue;
      const copy: Job = JSON.parse(JSON.stringify(job));
      copy.fromInstallers = { ...next, photos: fixPhotoList(next.photos, prev?.photos ?? []) };
      if (next.completedAt && copy.status !== 'done') copy.status = 'done';
      copy.updated = Date.now();
      list[i] = copy;
      dirty.current.add(copy.id);
    }
    if (rows.length || fb.length) commit(list);
    const lastAt = (r: { updated_at: string }[], d: string | null) => (r.length ? r[r.length - 1].updated_at : d);
    cursor.current = { jobs: lastAt(rows, cursor.current.jobs), packs: lastAt(fb, cursor.current.packs) };
    save(CURSOR_KEY, cursor.current);
    saveQueues();

    // Send what changed here.
    for (const id of [...dirty.current]) {
      const job = latest.current.find((j) => j.id === id);
      if (!job || job.example) {
        dirty.current.delete(id);
        continue;
      }
      const stamp = job.updated;
      const patch = new Map<string, Partial<Photo>>();
      let missing = 0;
      for (const p of allPhotos(job)) {
        if (p.path) continue;
        const path = await uploadPhoto(job.id, p, true);
        if (path) patch.set(p.id, isWeb ? { path, uri: '' } : { path });
        else if (hasLocal(p)) missing++;
      }
      patchPhotos(id, patch);
      const now = latest.current.find((j) => j.id === id);
      if (!now) continue;
      await pushJob(now);
      if (!missing && now.updated === stamp) dirty.current.delete(id);
      saveQueues();
    }
  }, [commit, patchPhotos, saveQueues]);

  // ---------------- Sync: installers ----------------
  const installerSync = useCallback(async () => {
    for (const p of packsRef.current.filter((x) => !x.synced)) {
      const stamp = p.updated;
      const done: Map<string, string> = new Map();
      let missing = 0;
      for (const ph of p.photos) {
        if (ph.path) continue;
        const path = await uploadPhoto(p.job.id, ph, false);
        if (path) done.set(ph.id, path);
        else if (hasLocal(ph)) missing++;
      }
      const cur = packsRef.current.find((x) => x.job.id === p.job.id);
      if (!cur) continue;
      const withPaths: Pack = { ...cur, photos: cur.photos.map((ph) => (done.has(ph.id) ? { ...ph, path: done.get(ph.id) } : ph)) };
      await pushPack(withPaths);
      commitPacks(packsRef.current.map((x) => (x.job.id === p.job.id ? { ...withPaths, synced: !missing && x.updated === stamp } : x)));
    }

    const rows = await pullMyPacks();
    const old = new Map(packsRef.current.map((p) => [p.job.id, p]));
    const list: Pack[] = rows.map((row) => {
      const local = old.get(row.id);
      const job = withLocalUris(row.pack, local?.job);
      if (local && !local.synced && local.updated >= (Number(row.installer_updated) || 0)) {
        return { ...local, job, status: row.status };
      }
      const photos = (row.installer_photos || []).map((p) => ({ ...p, uri: '' }));
      return {
        job,
        status: row.status,
        notes: row.installer_notes || '',
        photos: fixPhotoList(photos, local?.photos ?? []),
        complete: !!row.completed_at,
        updated: Number(row.installer_updated) || 0,
        synced: true,
      };
    });
    list.sort((a, b) => (a.job.installDate || '9').localeCompare(b.job.installDate || '9'));
    commitPacks(list);
  }, [commitPacks]);

  // Phones keep their own copy of every photo, so job packs work with no signal.
  const fetchPhotos = useCallback(async () => {
    if (isWeb) return;
    if (isAdmin) {
      for (const j of latest.current) {
        const patch = new Map<string, Partial<Photo>>();
        for (const p of allPhotos(j)) {
          if (!p.path || hasLocal(p)) continue;
          const uri = await downloadPhoto(p);
          if (uri) patch.set(p.id, { uri });
        }
        patchPhotos(j.id, patch);
      }
    } else {
      for (const pk of packsRef.current) {
        const got = new Map<string, string>();
        for (const p of [...allPhotos(pk.job), ...pk.photos]) {
          if (!p.path || hasLocal(p)) continue;
          const uri = await downloadPhoto(p);
          if (uri) got.set(p.id, uri);
        }
        if (!got.size) continue;
        const patch = new Map([...got].map(([k, uri]) => [k, { uri }] as const));
        commitPacks(packsRef.current.map((x) => (x.job.id === pk.job.id
          ? { ...x, job: patchJobPhotos(x.job, patch), photos: x.photos.map((p) => (got.has(p.id) ? { ...p, uri: got.get(p.id)! } : p)) }
          : x)));
      }
    }
  }, [isAdmin, patchPhotos, commitPacks]);

  const runSync = useCallback(async () => {
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    setSync((s) => ({ ...s, state: 'syncing' }));
    try {
      do {
        again.current = false;
        if (isAdmin) await adminSync();
        else await installerSync();
      } while (again.current && alive.current);
      if (alive.current) setSync({ state: 'idle', last: Date.now(), pending: pendingCount() });
      fetchPhotos().catch(() => {});
    } catch (e) {
      if (alive.current) {
        setSync((s) => ({
          ...s,
          state: isOffline(e) ? 'offline' : 'error',
          pending: pendingCount(),
          message: isOffline(e) ? 'No signal. Changes are saved here and will send later.' : String((e as Error)?.message ?? e),
        }));
      }
    } finally {
      running.current = false;
    }
  }, [isAdmin, adminSync, installerSync, fetchPhotos, pendingCount]);

  const syncSoon = useCallback((ms = 2000) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { runSync(); }, ms);
  }, [runSync]);

  // Sync when the app opens, when it comes back on screen, and every minute while open.
  useEffect(() => {
    if (!ready) return;
    runSync();
    const iv = setInterval(() => { if (AppState.currentState === 'active') runSync(); }, 60_000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') runSync(); });
    return () => {
      clearInterval(iv);
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [ready, runSync]);

  const markDirty = useCallback((id: string) => {
    dirty.current.add(id);
    saveQueues();
    syncSoon();
  }, [saveQueues, syncSoon]);

  const value = useMemo<Ctx>(() => ({
    ready,
    user,
    jobs,
    packs,
    profiles,
    settings,
    sync,
    syncNow: () => { runSync(); },
    getJob: (id) => jobs.find((j) => j.id === id),
    createJob: () => {
      const j = newJob(settings.surveyor);
      commit([j, ...latest.current]);
      markDirty(j.id);
      return j;
    },
    updateJob: (id, fn) => {
      const list = latest.current.map((j) => {
        if (j.id !== id) return j;
        const copy: Job = JSON.parse(JSON.stringify(j));
        fn(copy);
        copy.updated = Date.now();
        return copy;
      });
      commit(list);
      if (!list.find((j) => j.id === id)?.example) markDirty(id);
    },
    deleteJob: (id) => {
      const j = latest.current.find((x) => x.id === id);
      if (j) deletePhotoFiles(allPhotos(j));
      commit(latest.current.filter((x) => x.id !== id));
      dirty.current.delete(id);
      if (j && !j.example) {
        tombs.current.add(id);
        saveQueues();
        syncSoon(500);
      }
    },
    duplicateJob: (id) => {
      const j = latest.current.find((x) => x.id === id);
      if (!j) return undefined;
      const copy: Job = JSON.parse(JSON.stringify(j));
      copy.id = uid();
      copy.created = copy.updated = Date.now();
      copy.status = 'survey';
      copy.quoteNo = '';
      copy.revision = 'R00';
      copy.example = false;
      copy.photos = [];
      copy.assigned = [];
      delete copy.fromInstallers;
      copy.windows.forEach((w) => { w.id = uid(); w.photos = []; });
      commit([copy, ...latest.current]);
      markDirty(copy.id);
      return copy;
    },
    addExample: () => {
      const j = exampleJob();
      commit([j, ...latest.current.filter((x) => !x.example)]);
      return j;
    },
    saveSettings: (s) => {
      setSettings(s);
      AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s)).catch(() => {});
    },
    getPack: (id) => packs.find((p) => p.job.id === id),
    updatePack: (id, fn) => {
      commitPacks(packsRef.current.map((p) => {
        if (p.job.id !== id) return p;
        const copy: Pack = JSON.parse(JSON.stringify(p));
        fn(copy);
        copy.updated = Date.now();
        copy.synced = false;
        return copy;
      }));
      syncSoon();
    },
    clearLocal: async () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      await AsyncStorage.multiRemove([...SYNC_KEYS, JOBS_KEY, FIRST_KEY + user.id]);
    },
  }), [ready, user, jobs, packs, profiles, settings, sync, runSync, commit, commitPacks, markDirty, saveQueues, syncSoon]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('StoreProvider missing');
  return c;
}

/** "Synced 2 min ago", "Sending 3 changes…", etc. */
export function syncLabel(s: SyncState): string {
  if (s.state === 'syncing') return 'Syncing…';
  if (s.state === 'offline') return s.pending ? `Offline · ${s.pending} change${s.pending === 1 ? '' : 's'} waiting` : 'Offline · saved on this device';
  if (s.state === 'error') return 'Sync problem · tap to retry';
  if (s.pending) return `${s.pending} change${s.pending === 1 ? '' : 's'} to send`;
  if (!s.last) return 'Not synced yet';
  const mins = Math.floor((Date.now() - s.last) / 60000);
  return mins < 1 ? 'Synced just now' : mins < 60 ? `Synced ${mins} min ago` : 'Synced over an hour ago';
}
