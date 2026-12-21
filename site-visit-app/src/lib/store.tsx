import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, type Job, type Settings, type WindowItem } from './types';
import { deletePhotoFiles } from './photos';

const JOBS_KEY = 'dd.jobs.v1';
const SETTINGS_KEY = 'dd.settings.v1';
const SEEDED_KEY = 'dd.seeded.v1';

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

type Ctx = {
  ready: boolean;
  jobs: Job[];
  settings: Settings;
  getJob: (id: string) => Job | undefined;
  createJob: () => Job;
  updateJob: (id: string, fn: (j: Job) => void) => void;
  deleteJob: (id: string) => void;
  duplicateJob: (id: string) => Job | undefined;
  saveSettings: (s: Settings) => void;
  addExample: () => Job;
};
const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Job[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [rawJobs, rawSettings, seeded] = await Promise.all([
          AsyncStorage.getItem(JOBS_KEY), AsyncStorage.getItem(SETTINGS_KEY), AsyncStorage.getItem(SEEDED_KEY),
        ]);
        let list: Job[] = rawJobs ? JSON.parse(rawJobs) : [];
        if (!list.length && !seeded) {
          list = [exampleJob()];
          AsyncStorage.setItem(JOBS_KEY, JSON.stringify(list)).catch(() => {});
          AsyncStorage.setItem(SEEDED_KEY, '1').catch(() => {});
        }
        latest.current = list;
        setJobs(list);
        if (rawSettings) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) });
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persist = useCallback((list: Job[]) => {
    latest.current = list;
    setJobs(list);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(JOBS_KEY, JSON.stringify(latest.current)).catch(() => {});
    }, 300);
  }, []);

  const value = useMemo<Ctx>(() => ({
    ready,
    jobs,
    settings,
    getJob: (id) => jobs.find((j) => j.id === id),
    createJob: () => {
      const j = newJob(settings.surveyor);
      persist([j, ...latest.current]);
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
      persist(list);
    },
    deleteJob: (id) => {
      const j = latest.current.find((x) => x.id === id);
      if (j) deletePhotoFiles([...j.photos, ...j.windows.flatMap((w) => w.photos)]);
      persist(latest.current.filter((x) => x.id !== id));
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
      copy.windows.forEach((w) => { w.id = uid(); w.photos = []; });
      persist([copy, ...latest.current]);
      return copy;
    },
    addExample: () => {
      const j = exampleJob();
      persist([j, ...latest.current.filter((x) => !x.example)]);
      return j;
    },
    saveSettings: (s) => {
      setSettings(s);
      AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s)).catch(() => {});
    },
  }), [ready, jobs, settings, persist]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('StoreProvider missing');
  return c;
}
