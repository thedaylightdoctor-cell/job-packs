// Builds the customer quotation and the installer job pack as A4 PDFs.
// The quotation shows itemised products but only three prices: Subtotal ex VAT, VAT and Total inc VAT.
// The job pack never shows prices.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { LOGO_DATA_URI } from '../data/logo';
import { adaptorCode, describe, oldType, windowCode } from './catalog';
import { photoDataUri } from './photos';
import { buildQuote, money, validUntil } from './pricing';
import type { Job, Photo, Settings, WindowItem } from './types';

export const COMPANY = {
  name: 'The Daylight Doctor Ltd',
  address: '87 London Road, Cowplain, PO8 8XB',
  phone: '0800 448 0184',
  mobile: '07452 834390',
  email: 'info@daylightdoctor.co.uk',
  web: 'roofwindowshampshire.co.uk',
  companyNo: '12382372',
  vatNo: '386 8699 11',
};

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nl = (s: string) => esc(s).replace(/\n/g, '<br>');

export function fmtDate(d: string): string {
  if (!d) return '';
  const t = new Date(d + 'T12:00:00');
  return isNaN(t.getTime()) ? d : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

const BASE_CSS = `
  @page { size: A4; margin: 16mm 15mm 16mm 15mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #1f2e38; font-size: 10.5pt; line-height: 1.45; margin: 0; }
  h1 { font-size: 17pt; color: #17344a; margin: 0 0 2mm; }
  h2 { font-size: 11.5pt; color: #17344a; margin: 6mm 0 2mm; padding-bottom: 1.2mm; border-bottom: 0.6pt solid #d6e0e7; }
  h2::before { content: ''; display: inline-block; width: 2.2mm; height: 3.6mm; background: #f2b632; margin-right: 2mm; vertical-align: -0.4mm; }
  p { margin: 0 0 2.2mm; }
  .muted { color: #5a6c78; }
  .grid { display: flex; flex-wrap: wrap; gap: 2mm 6mm; }
  .kv { width: calc(50% - 3mm); }
  .kv b { display: block; font-size: 7.5pt; letter-spacing: .06em; text-transform: uppercase; color: #5a6c78; }
  table { width: 100%; border-collapse: collapse; }
  td, th { text-align: left; vertical-align: top; padding: 1.6mm 2mm; }
  .panel { background: #eef4f8; border-radius: 2mm; padding: 3mm 4mm; }
  .code { font-family: Menlo, 'Courier New', monospace; font-weight: 600; }
  .avoid { page-break-inside: avoid; }
`;

// ---------------- Customer quotation ----------------
function windowRows(job: Job, w: WindowItem, i: number): string {
  const date = job.quoteDate || job.visitDate;
  const wc = windowCode(w);
  const rows: [string, string][] = [];
  const existing = [w.existingMake, w.existingType].filter(Boolean).join(' ');
  if (existing) rows.push(['Existing window', existing]);
  if (wc) rows.push(['New VELUX window', `<span class="code">${esc(wc)}</span> ${esc(describe(wc, date))}${w.customerSupplied ? ' (supplied by customer)' : ''}`]);
  if (w.flashing) rows.push(['Flashing', `<span class="code">${esc(w.flashing)}</span> ${esc(describe(w.flashing, date))}`]);
  const ad = adaptorCode(w);
  if (ad) rows.push(['Adaptor', `<span class="code">${esc(ad)}</span> ${esc(describe(ad, date))}`]);
  rows.push(['Blind', w.blind ? `<span class="code">${esc(w.blind)}</span> ${esc(describe(w.blind, date))}` : 'None included']);
  if (w.trim) rows.push(['Trim', 'uPVC finishing trim to cover the reveal gap']);
  return `<div class="avoid win">
    <div class="winhead"><span class="num">${i + 1}</span>${esc(w.room || 'Window ' + (i + 1))}</div>
    <table>${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}</table>
  </div>`;
}

export function quoteHtml(job: Job, s: Settings, bookName: string): string {
  const q = buildQuote(job, s, bookName);
  const n = job.windows.length;
  const provisional = q.missing.length > 0;
  const ref = [job.quoteNo, job.revision].filter(Boolean).join(' / ') || 'Draft';
  const codes = job.windows.map(windowCode).filter(Boolean);
  const oldCodes = job.windows.map((w) => [w.existingMake === 'VELUX' ? '' : w.existingMake, w.existingType].filter(Boolean).join(' ')).filter(Boolean);
  const isReplacement = job.windows.some((w) => w.existingType || w.existingMake !== 'VELUX');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}
    .top { text-align: center; margin-bottom: 4mm; }
    .top img { width: 62mm; }
    .top .co { font-size: 8.5pt; color: #5a6c78; margin-top: 1mm; }
    .band { height: 1.4mm; background: #17344a; border-bottom: 1.1mm solid #f2b632; margin: 2mm 0 5mm; }
    .meta { display: flex; justify-content: space-between; gap: 6mm; }
    .meta .box { flex: 1; }
    .ref { text-align: right; }
    .ref .big { font-size: 13pt; font-weight: 700; color: #17344a; }
    .win { border: 0.6pt solid #d6e0e7; border-radius: 2mm; margin-bottom: 3mm; overflow: hidden; }
    .winhead { background: #eef4f8; padding: 1.8mm 3mm; font-weight: 700; color: #17344a; }
    .num { display: inline-block; background: #17344a; color: #fff; border-radius: 1mm; padding: 0 1.6mm; margin-right: 2mm; font-size: 9pt; }
    .win th { width: 34mm; color: #5a6c78; font-weight: 600; font-size: 9.5pt; }
    .total { margin-top: 5mm; border: 0.8pt solid #17344a; border-radius: 2mm; overflow: hidden; }
    .total td { padding: 2.4mm 4mm; font-size: 11pt; }
    .total td:last-child { text-align: right; font-variant-numeric: tabular-nums; }
    .total tr.grand td { background: #17344a; color: #fff; font-weight: 700; font-size: 12.5pt; }
    .prov { background: #fff4d6; border: 0.8pt solid #f2b632; border-radius: 2mm; padding: 2.4mm 4mm; font-weight: 700; color: #7a4d00; margin-bottom: 4mm; }
    .note { font-weight: 700; }
    .foot { margin-top: 6mm; font-size: 8.5pt; color: #5a6c78; text-align: center; border-top: 0.6pt solid #d6e0e7; padding-top: 2mm; }
  </style></head><body>
  <div class="top"><img src="${LOGO_DATA_URI}"><div class="co">${esc(COMPANY.address)} · ${esc(COMPANY.phone)} · ${esc(COMPANY.mobile)}<br>${esc(COMPANY.email)} · ${esc(COMPANY.web)}</div></div>
  <div class="band"></div>
  ${provisional ? '<div class="prov">PROVISIONAL: some items still need a confirmed price.</div>' : ''}
  ${job.example ? '<div class="prov">TEST ONLY: example job, not a real quotation.</div>' : ''}
  <div class="meta">
    <div class="box"><h1>Your Roof Window Quotation</h1>
      <p><b>${esc(job.customer.name || 'Customer')}</b><br>${nl([job.customer.address, job.customer.postcode].filter(Boolean).join('\n'))}
      ${job.customer.phone || job.customer.email ? '<br>' + esc([job.customer.phone, job.customer.email].filter(Boolean).join(' | ')) : ''}</p></div>
    <div class="box ref"><div class="big">Quotation ${esc(ref)}</div>
      <div>Date: ${esc(fmtDate(job.quoteDate))}</div><div>Valid until: ${esc(validUntil(job.quoteDate))}</div></div>
  </div>

  <h2>Scope of Works — ${isReplacement ? 'Replacement of' : 'Supply and installation of'} ${n} Roof Window${n === 1 ? '' : 's'}</h2>
  ${isReplacement ? `<p>Carefully remove ${n} existing ${esc(oldCodes.join(', ') || '')} roof window${n === 1 ? '' : 's'} and associated flashing kit${n === 1 ? '' : 's'}. Protect the immediate working areas.</p>` : ''}
  <p>Supply and install ${esc(codes.length ? codes.map((c) => '1 × VELUX ' + c).join(', ') : 'the VELUX products listed below')}, together with the flashing and accessories listed below, suitable for the confirmed ${esc((job.site.roof || 'roof').toLowerCase())} roof covering.</p>

  ${job.windows.map((w, i) => windowRows(job, w, i)).join('')}

  <h2>Installation and included works</h2>
  <p>Work from inside where safe and practical, using the window opening for access to help avoid scaffolding costs and reduce the risk of damage to the roof covering.</p>
  <p>Install the window and flashing to VELUX instructions. Weatherproof and reinstate the roof covering immediately around the window, within one tile width where necessary.</p>
  <p>Retain sound, compatible internal reveals. Fill minor plaster pops caused by installation; substantial plastering and decorating are excluded. Check operation, remove installation waste and leave the working area clean and tidy.</p>
  ${job.quoteNotes ? `<h2>Job notes</h2><div class="panel">${nl(job.quoteNotes)}</div>` : ''}

  <h2>Important assumptions and exclusions</h2>
  <p>Based on a suitable existing opening, sound supporting timbers and linings, compatible roof covering and pitch, and safe internal access.</p>

  ${isReplacement ? `<h2>Building Regulations and FENSA registration</h2>
  <p>For qualifying replacement work, we arrange FENSA registration, Local Authority notification and the associated certificate. Replacement work must comply with applicable Building Regulations in England and Wales. FENSA is an approved certification route; Building Control approval is an alternative.</p>
  <h2>Guarantees and warranty</h2>
  <p>Includes the applicable ten-year insurance-backed installation guarantee, subject to eligibility and policy terms. Insurance-backed cover is required under FENSA rules for qualifying private-home installations.</p>
  <p class="note">Whoever replaces any window or door for you, please ensure they can provide the appropriate Building Regulations certification and confirm any insurance-backed guarantee in writing before work starts. Obtaining missing approval retrospectively can involve additional cost.</p>
  <p>The VELUX roof window carries a ten-year manufacturer guarantee, subject to VELUX terms. Applicable flashing cover follows the manufacturer's conditions.</p>` : `<h2>Guarantees and warranty</h2><p>VELUX products carry the applicable manufacturer guarantee, subject to VELUX terms.</p>`}

  <h2>Customer responsibilities</h2>
  <p>Please clear access and move furniture and fragile belongings from the work area.</p>

  <div class="avoid">
  <h2>Your quotation total</h2>
  <table class="total">
    <tr><td>Subtotal excluding VAT</td><td>${money(q.subtotal)}</td></tr>
    <tr><td>VAT at ${Math.round(s.vatRate * 100)}%</td><td>${money(q.vat)}</td></tr>
    <tr class="grand"><td>TOTAL INCLUDING VAT</td><td>${money(q.total)}</td></tr>
  </table>
  <p style="margin-top:4mm">This quotation is valid until ${esc(validUntil(job.quoteDate))}. Should VELUX introduce a price increase before this date, we reserve the right to review the quotation.</p>
  <p>No deposit is required. On completion, once you are happy, we will send the invoice, which should be paid as soon as is practicable.</p>
  </div>
  <div class="foot">${esc(COMPANY.name)} · ${esc(COMPANY.address)} · Company No. ${esc(COMPANY.companyNo)} · VAT No. ${esc(COMPANY.vatNo)}</div>
  </body></html>`;
}

// ---------------- Installer job pack ----------------
export function materials(job: Job): [string, number][] {
  const m = new Map<string, number>();
  const add = (c: string) => c && m.set(c, (m.get(c) || 0) + 1);
  for (const w of job.windows) {
    if (!w.customerSupplied) add(windowCode(w));
    add(w.flashing);
    add(adaptorCode(w));
    add(w.blind);
  }
  const out = [...m.entries()];
  const trims = job.windows.filter((w) => w.trim).length;
  if (trims) out.push(['uPVC finishing trim', trims]);
  const supplied = job.windows.filter((w) => w.customerSupplied && windowCode(w)).length;
  if (supplied) out.push(['Customer-supplied window(s) on site', supplied]);
  return out;
}

async function photoGrid(list: Photo[]): Promise<string> {
  if (!list.length) return '';
  const cells = await Promise.all(list.map(async (p, i) => {
    const src = await photoDataUri(p);
    return src ? `<figure><img src="${src}"><figcaption>${esc(p.caption || 'Photo ' + (i + 1))}</figcaption></figure>` : '';
  }));
  return `<div class="photos">${cells.join('')}</div>`;
}

export async function jobPackHtml(job: Job): Promise<string> {
  const flags: string[] = [];
  if (job.site.inside === 'No') flags.push('NOT working from inside');
  if (job.site.inside === 'Check') flags.push('Check if work from inside is possible');
  if (job.site.scaffold === 'Needed') flags.push('SCAFFOLD NEEDED');
  if (job.site.scaffold === 'Check') flags.push('Scaffold to be checked');
  if (job.windows.some((w) => w.scaffold)) flags.push('Scaffold needed for some windows');
  const kv = (pairs: [string, string][]) =>
    `<div class="grid">${pairs.filter(([, v]) => v).map(([k, v]) => `<div class="kv"><b>${esc(k)}</b>${nl(v)}</div>`).join('')}</div>`;
  const mats = materials(job);
  const wins = await Promise.all(job.windows.map(async (w, i) => {
    const ot = oldType(w);
    const size = w.width || w.height ? `${w.width || '?'} × ${w.height || '?'} mm` : '';
    const extras = [w.trim && 'uPVC finishing trim', w.combo && 'Combination flashing', w.scaffold && 'Scaffold needed', w.customerSupplied && 'Window supplied by customer'].filter(Boolean).join(', ');
    return `<div class="avoid"><h2>Window ${i + 1}${w.room ? ' — ' + esc(w.room) : ''}<span class="right code">${esc(windowCode(w))}</span></h2>
      ${kv([
        ['Existing', [w.existingMake, w.existingType].filter(Boolean).join(' ')],
        ['Opening size', size],
        ['Pitch', w.pitch ? w.pitch + '°' : ''],
        ['Replacement size note', ot?.note || ''],
        ['New window', windowCode(w)],
        ['Flashing', w.flashing],
        ['Adaptor', adaptorCode(w)],
        ['Blind', w.blind],
        ['Extras', extras],
        ['Notes', w.notes],
      ])}</div>${await photoGrid(w.photos)}`;
  }));
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}
    .head { display: flex; align-items: center; justify-content: space-between; }
    .head img { width: 50mm; }
    .head .t { text-align: right; }
    .head .t div:first-child { font-size: 17pt; font-weight: 800; color: #17344a; }
    .band { height: 1.4mm; background: #17344a; border-bottom: 1.1mm solid #f2b632; margin: 3mm 0 4mm; }
    .flags { background: #f2b632; color: #17344a; font-weight: 700; border-radius: 2mm; padding: 2.4mm 4mm; margin: 2mm 0 3mm; }
    .mats td { border-bottom: 0.5pt solid #e3eaef; font-size: 11pt; }
    .mats tr:nth-child(odd) td { background: #eef4f8; }
    .mats td:last-child { text-align: right; font-weight: 700; width: 20mm; }
    .right { float: right; font-size: 10pt; color: #17344a; }
    .photos { display: flex; flex-wrap: wrap; gap: 3mm; margin: 2mm 0 4mm; }
    figure { margin: 0; width: calc(50% - 1.5mm); page-break-inside: avoid; }
    figure img { width: 100%; max-height: 70mm; object-fit: contain; background: #eef4f8; border-radius: 1.5mm; }
    figcaption { font-size: 8.5pt; color: #5a6c78; margin-top: 1mm; }
    .nb { font-size: 8.5pt; color: #5a6c78; margin-top: 6mm; }
  </style></head><body>
  <div class="head"><img src="${LOGO_DATA_URI}"><div class="t"><div>INSTALLER JOB PACK</div>
    <div>${esc(job.quoteNo ? 'Ref ' + job.quoteNo : 'No quote ref')} · Surveyed ${esc(fmtDate(job.visitDate))}${job.surveyor ? ' by ' + esc(job.surveyor) : ''}</div></div></div>
  <div class="band"></div>
  <h2>Customer & visit</h2>
  ${kv([
    ['Customer', job.customer.name || 'Not recorded'],
    ['Phone', job.customer.phone],
    ['Address', [job.customer.address, job.customer.postcode].filter(Boolean).join(', ')],
    ['Email', job.customer.email],
    ['Install date', job.installDate ? fmtDate(job.installDate) : 'To be confirmed'],
    ['Installers', job.installers],
  ])}
  <h2>Materials to load <span class="right">${job.windows.length} window${job.windows.length === 1 ? '' : 's'}</span></h2>
  ${mats.length ? `<table class="mats">${mats.map(([c, q]) => `<tr><td class="code">${esc(c)}</td><td>× ${q}</td></tr>`).join('')}</table>` : '<p class="muted">No product codes recorded yet.</p>'}
  <h2>Site & access</h2>
  ${flags.length ? `<div class="flags">${esc(flags.join('  |  '))}</div>` : ''}
  ${kv([
    ['Property', job.site.property], ['Roof covering', job.site.roof], ['Roof pitch', job.site.pitch ? job.site.pitch + '°' : ''],
    ['Storeys', job.site.storeys], ['Internal access', job.site.access], ['Access notes', job.site.accessNotes],
    ['Work from inside', job.site.inside], ['Scaffold', job.site.scaffold], ['Parking', job.site.parking],
    ['Hazards & pets', job.site.hazards], ['Rooms cleared', job.site.clearRooms ? 'Customer asked to clear rooms' : 'Not agreed, check on arrival'],
  ])}
  ${job.installerNotes ? `<h2>Notes for installers</h2><div class="panel">${nl(job.installerNotes)}</div>` : ''}
  ${wins.join('')}
  ${job.photos.length ? `<h2>Other photos</h2>${await photoGrid(job.photos)}` : ''}
  <p class="nb">${esc(COMPANY.name)} · ${esc(COMPANY.phone)} · ${esc(COMPANY.mobile)}. This job pack contains no prices.</p>
  </body></html>`;
}

// ---------------- Output ----------------
const safe = (s: string) => s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');

export function quoteFileName(job: Job): string {
  const name = safe(job.customer.name.split(' ').slice(0, 2).join(' ') || 'Customer');
  return job.quoteNo ? `QUOTATION${safe(job.quoteNo)}_${job.revision || 'R00'}_${name}.pdf` : `QUOTATION_DRAFT_${name}.pdf`;
}
export function packFileName(job: Job): string {
  return `JOBPACK_${safe(job.quoteNo || 'NOREF')}_${safe(job.customer.name || 'Customer')}.pdf`;
}

/** Make the PDF and open the share sheet (WhatsApp, email, Files, AirDrop…). On web, opens print. */
export async function makeAndShare(html: string, fileName: string): Promise<void> {
  if (Platform.OS === 'web') {
    printHtmlOnWeb(html, fileName);
    return;
  }
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  let shareUri = uri;
  try {
    const dest = new File(Paths.cache, fileName);
    if (dest.exists) dest.delete();
    await new File(uri).copy(dest);
    shareUri = dest.uri;
  } catch {
    // fall back to the generated name
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(shareUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: fileName });
  } else {
    await Print.printAsync({ uri: shareUri });
  }
}

/** expo-print on the web prints the whole app screen, so print the document from a hidden frame. */
function printHtmlOnWeb(html: string, fileName: string): void {
  const doc = (globalThis as unknown as { document: any }).document;
  const frame = doc.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  const title = fileName.replace(/\.pdf$/i, '');
  frame.srcdoc = html.includes('<title>') ? html : html.replace('<head>', `<head><title>${title}</title>`);
  frame.onload = () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 60000);
  };
  doc.body.appendChild(frame);
}
