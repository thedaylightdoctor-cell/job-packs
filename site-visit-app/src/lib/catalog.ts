// Product catalogue built from the VELUX Product Master Files (list prices only, £ ex VAT).
// No supplier discounts or internal costs live in this app.
import book2027 from '../data/prices-2027.json';
import book2026 from '../data/prices-2026.json';
import discontinued2027 from '../data/discontinued-2027.json';
import type { Job, WindowItem } from './types';

type Book = { name: string; from: string; prices: Record<string, [string, number]> };
const B2027 = book2027 as unknown as Book;
const B2026 = book2026 as unknown as Book;
const DISC = new Set(discontinued2027 as string[]);

/** Quotes dated from 1 January 2027 use the February 2027 file; earlier quotes use July 2026. */
export function bookFor(date: string): Book {
  return date >= '2027-01-01' ? B2027 : B2026;
}

export function priceOf(code: string, date: string): number | null {
  const hit = bookFor(date).prices[code];
  return hit ? hit[1] : null;
}

export function describe(code: string, date: string): string {
  return (bookFor(date).prices[code] || B2027.prices[code] || B2026.prices[code] || ['', 0])[0];
}

export function isDiscontinued(code: string): boolean {
  return DISC.has(code);
}

// ---------- Sizes ----------
const W: Record<string, number> = { C: 55, F: 66, M: 78, P: 94, S: 114, U: 134 };
const H: Record<string, number> = { '01': 70, '02': 78, '04': 98, '06': 118, '08': 140, '10': 160 };

export function dims(size: string): { w: number; h: number } | null {
  const w = W[size[0]];
  const h = H[size.slice(2)];
  return w && h ? { w, h } : null;
}
export function sizeLabel(size: string): string {
  const d = dims(size);
  return d ? `${size}  ${d.w} × ${d.h} cm` : size;
}

export const COMMON_SIZES = ['CK02', 'CK04', 'FK06', 'MK04', 'MK06', 'MK08', 'PK10', 'SK06', 'UK04', 'UK08'];

// ---------- Window products ----------
export type ProductInfo = { code: string; title: string; sub: string; opening: 'pivot' | 'tophung' };
export const PRODUCTS: ProductInfo[] = [
  { code: 'GGU', title: 'GGU centre-pivot', sub: 'White maintenance-free polyurethane', opening: 'pivot' },
  { code: 'GPU', title: 'GPU top-hung', sub: 'White maintenance-free polyurethane', opening: 'tophung' },
  { code: 'GGL', title: 'GGL centre-pivot', sub: 'Pine (30xx) or white painted (20xx)', opening: 'pivot' },
  { code: 'GPL', title: 'GPL top-hung', sub: 'Pine (30xx) or white painted (20xx)', opening: 'tophung' },
  { code: 'GBL', title: 'GBL low-pitch kit', sub: 'For roofs down to 10°, flashing included', opening: 'pivot' },
];
export const productInfo = (c: string) => PRODUCTS.find((p) => p.code === c);

const PREFERRED = ['0070', '0068', '0066', '3068', '2068', '3070', '2070', '3066', '2066', '0069', '3069', '2069', '007030', 'S10G03'];

function codesStarting(prefix: string, date: string): string[] {
  return Object.keys(bookFor(date).prices).filter((c) => c.startsWith(prefix));
}

/** Sizes that exist in the price list for a window product. */
export function sizesFor(product: string, date: string): string[] {
  const set = new Set<string>();
  for (const c of codesStarting(product + ' ', date)) set.add(c.split(' ')[1]);
  return [...set].sort((a, b) => a.localeCompare(b));
}

export type Option = { value: string; label: string; sub?: string; price?: number | null; warn?: string };

export function variantsFor(product: string, size: string, date: string): Option[] {
  const prefix = `${product} ${size} `;
  return codesStarting(prefix, date)
    .map((code) => {
      const v = code.slice(prefix.length);
      return { value: v, label: v, sub: describe(code, date), price: priceOf(code, date), warn: isDiscontinued(code) ? 'Discontinued 1 Feb 2027' : undefined };
    })
    .sort((a, b) => {
      const ia = PREFERRED.indexOf(a.value), ib = PREFERRED.indexOf(b.value);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.value.localeCompare(b.value);
    });
}

export function windowCode(w: WindowItem): string {
  return w.product && w.size && w.variant ? `${w.product} ${w.size} ${w.variant}` : '';
}

// ---------- Existing windows and conversions ----------
export type OldType = { value: string; size: string; note?: string; pre2000?: boolean; ggl5?: boolean };
export const OLD_VELUX: OldType[] = [
  { value: 'GGL 1', size: 'MK04', pre2000: true, note: 'Verify label and opening' },
  { value: 'GGL 2', size: 'MK08', pre2000: true },
  { value: 'GGL 3', size: 'PK10', pre2000: true },
  { value: 'GGL 4', size: 'SK06', pre2000: true, note: 'Single or combined?' },
  { value: 'GGL 5', size: 'FK06', pre2000: true, ggl5: true, note: 'Add uPVC trim (700 to 660 mm). EW/EL FK06 6000' },
  { value: 'TGL 5', size: 'FK06', pre2000: true, ggl5: true, note: 'Add uPVC trim. EW/EL FK06 6000' },
  { value: 'GGL 6', size: 'CK04', pre2000: true },
  { value: 'GGL 7', size: 'UK04', pre2000: true, note: 'Never PK10' },
  { value: 'GGL 8', size: 'UK08', pre2000: true, note: 'Check compatibility' },
  { value: 'GGL 104', size: 'CK04', pre2000: true, note: 'Check plate' },
  { value: 'GGL 206', size: 'FK06', pre2000: true, note: 'Verify operation and fit' },
  { value: 'GHL 206', size: 'FK06', pre2000: true, note: 'Verify operation and fit' },
  { value: 'GGL 304', size: 'MK04', pre2000: true },
  { value: 'GGL 306', size: 'MK06', pre2000: true },
  { value: 'GGL 308', size: 'MK08', pre2000: true },
  { value: 'GGL 410', size: 'PK10', pre2000: true, note: 'GGU or GPU per approved operation' },
  { value: 'GGL 606', size: 'SK06', pre2000: true },
  { value: 'GHL M04', size: 'MK04' },
  { value: 'GHL M06', size: 'MK06' },
  { value: 'GPL M06', size: 'MK06' },
  { value: 'GGL S06', size: 'SK06', note: 'Check pitch' },
  { value: 'GGL C02', size: 'CK02' },
  ...COMMON_SIZES.map((s) => ({ value: `GGL ${s}`, size: s })),
];
export const MAKES = ['VELUX', 'Keylite', 'Roto', 'Fakro', 'Other'];
export const ROOFS = ['Plain tile', 'Profiled tile', 'Interlocking tile', 'Natural slate', 'Fibre-cement slate', 'Other'];
export const ROOMS = ['Bedroom', 'Bathroom', 'En-suite', 'Landing', 'Stairwell', 'Loft room', 'Kitchen', 'Lounge', 'Office'];
export const PHOTO_TAGS = ['ID plate', 'Inside', 'Outside', 'Reveal', 'Roof', 'Access', 'Damage'];

export function oldType(w: WindowItem): OldType | undefined {
  if (w.existingMake !== 'VELUX') return undefined;
  return OLD_VELUX.find((o) => o.value === w.existingType);
}

// ---------- Flashings ----------
const isSlate = (roof: string) => /slate/i.test(roof);

export function flashingFamily(job: Job, w: WindowItem): string {
  const ot = oldType(w);
  if (w.product === 'GBL') return '';
  if (ot?.pre2000 && !w.adaptor) return isSlate(job.site.roof) ? 'EL' : 'EW';
  if (/plain/i.test(job.site.roof)) return 'EDP';
  if (isSlate(job.site.roof)) return 'EDL';
  return 'EDW';
}

export function suggestFlashing(job: Job, w: WindowItem, date: string): string {
  if (!w.size || w.product === 'GBL') return '';
  const fam = flashingFamily(job, w);
  const want = oldType(w)?.ggl5 ? '6000' : '1000';
  const exact = `${fam} ${w.size} ${want}`;
  if (priceOf(exact, date) != null) return exact;
  const any = codesStarting(`${fam} ${w.size} `, date)[0];
  return any || '';
}

export function flashingOptions(size: string, date: string): Option[] {
  if (!size) return [];
  const fams = ['EDW', 'EDP', 'EDL', 'EW', 'EL'];
  const out: Option[] = [];
  for (const f of fams) {
    for (const code of codesStarting(`${f} ${size} `, date).sort()) {
      out.push({ value: code, label: code, sub: describe(code, date), price: priceOf(code, date), warn: isDiscontinued(code) ? 'Discontinued 1 Feb 2027' : undefined });
    }
  }
  return out;
}

export function adaptorCode(w: WindowItem): string {
  return w.adaptor && w.size ? `ELX ${w.size} 0000` : '';
}

// ---------- Blinds ----------
export const BLIND_TYPES: Option[] = [
  { value: 'DKL', label: 'DKL blackout blind', sub: 'Manual, inside' },
  { value: 'FHC', label: 'FHC energy blackout', sub: 'Manual, inside' },
  { value: 'DFD', label: 'DFD duo blackout', sub: 'Blackout + pleated' },
  { value: 'DML', label: 'DML electric blackout', sub: 'Electric, inside' },
  { value: 'DSL', label: 'DSL solar blackout', sub: 'Solar, inside' },
  { value: 'FHL', label: 'FHL pleated blind', sub: 'Manual, inside' },
  { value: 'MHL', label: 'MHL anti-heat blind', sub: 'Manual, outside' },
  { value: 'MSL', label: 'MSL solar anti-heat', sub: 'Solar, outside' },
  { value: 'SSL', label: 'SSL solar shutter', sub: 'Solar, outside' },
];

export function blindOptions(type: string, size: string, date: string): Option[] {
  if (!type || !size) return [];
  return codesStarting(`${type} ${size} `, date)
    .sort((a, b) => {
      const pa = /1025SWL|0000S|5060S/.test(a) ? 0 : 1, pb = /1025SWL|0000S|5060S/.test(b) ? 0 : 1;
      return pa - pb || a.localeCompare(b);
    })
    .map((code) => ({ value: code, label: code.split(' ')[2], sub: describe(code, date), price: priceOf(code, date), warn: isDiscontinued(code) ? 'Discontinued 1 Feb 2027' : undefined }));
}

/** All product codes on a window, in quote order. */
export function codesOn(w: WindowItem): { code: string; kind: 'window' | 'flashing' | 'adaptor' | 'blind' }[] {
  const out: { code: string; kind: 'window' | 'flashing' | 'adaptor' | 'blind' }[] = [];
  const wc = windowCode(w);
  if (wc) out.push({ code: wc, kind: 'window' });
  if (w.flashing) out.push({ code: w.flashing, kind: 'flashing' });
  const ad = adaptorCode(w);
  if (ad) out.push({ code: ad, kind: 'adaptor' });
  if (w.blind) out.push({ code: w.blind, kind: 'blind' });
  return out;
}
