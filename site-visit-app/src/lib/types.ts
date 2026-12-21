export type Status = 'survey' | 'quoted' | 'accepted' | 'booked' | 'done';

export type Photo = {
  id: string;
  uri: string; // file:// on phones, data: URI on web; '' once only the online copy is kept
  path?: string; // online copy in the photos bucket: <job id>/<photo id>.jpg
  width: number;
  height: number;
  caption: string;
};

export type WindowItem = {
  id: string;
  room: string;
  existingMake: string; // VELUX, Keylite, Roto, Fakro, Other
  existingType: string; // e.g. GGL 4, GGL 104, Keylite 01
  width: string; // mm
  height: string; // mm
  pitch: string; // degrees
  // New window, built from dropdowns
  product: string; // GGU, GPU, GGL, GPL, GBL, or '' for none
  size: string; // e.g. SK06
  variant: string; // e.g. 0070
  flashing: string; // full code, e.g. EDW SK06 1000, or ''
  adaptor: boolean; // ELX size-matched adaptor
  blind: string; // full code, or ''
  trim: boolean; // uPVC finishing trim (GGL-5 to FK06)
  customerSupplied: boolean; // window supplied by customer: install charged, window not
  combo: boolean;
  scaffold: boolean;
  notes: string;
  photos: Photo[];
  prices: Record<string, number>; // per-code price overrides, £ ex VAT
};

export type ExtraLine = { id: string; description: string; amount: number }; // £ ex VAT

export type Job = {
  id: string;
  created: number;
  updated: number;
  status: Status;
  quoteNo: string;
  revision: string;
  visitDate: string; // YYYY-MM-DD
  quoteDate: string; // YYYY-MM-DD
  surveyor: string;
  installers: string;
  installDate: string;
  customer: { name: string; phone: string; email: string; address: string; postcode: string };
  site: {
    property: string;
    roof: string;
    pitch: string;
    storeys: string;
    access: string;
    accessNotes: string;
    inside: string;
    scaffold: string;
    parking: string;
    hazards: string;
    clearRooms: boolean;
  };
  windows: WindowItem[];
  extras: ExtraLine[];
  installOverride: string; // '' = use the standard rate, otherwise £ ex VAT
  quoteNotes: string; // job-specific inclusions / exclusions shown on the quote
  installerNotes: string;
  photos: Photo[];
  example?: boolean;
  assigned?: string[]; // installer account ids who can see the job pack (once booked)
  fromInstallers?: InstallerFeedback; // what the installers added, synced back
};

/** What the installers send back on a job pack. */
export type InstallerFeedback = {
  notes: string;
  photos: Photo[];
  completedAt: string | null;
  completedBy: string; // installer name
  updated: number;
};

/** A job pack as an installer sees it: the job with every price removed. */
export type Pack = {
  job: Job; // prices, extras, quote notes and install rate removed
  status: Status;
  notes: string; // installer's notes
  photos: Photo[]; // installer's photos
  complete: boolean;
  updated: number; // installer's last change
  synced: boolean;
};

export type Profile = { id: string; name: string; role: 'admin' | 'installer' };

export type Settings = {
  surveyor: string;
  installFirst: number;
  installEach: number;
  trimPrice: number;
  vatRate: number;
};

export const DEFAULT_SETTINGS: Settings = {
  surveyor: 'Ian',
  installFirst: 500,
  installEach: 300,
  trimPrice: 60,
  vatRate: 0.2,
};
