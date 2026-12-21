// Customer pricing from The Daylight Doctor quotation rules:
// materials at full ex-VAT list price, installation £500 first window + £300 each additional,
// agreed extras, then VAT. Internal costs and margins are deliberately not in this app.
import { codesOn, describe, isDiscontinued, priceOf } from './catalog';
import type { Job, Settings } from './types';

export type QuoteLine = {
  key: string;
  windowId?: string;
  code?: string;
  description: string;
  qty: number;
  unit: number | null; // £ ex VAT, null = price missing
  listUnit: number | null;
  overridden: boolean;
  warn?: string;
  kind: 'window' | 'flashing' | 'adaptor' | 'blind' | 'trim' | 'install' | 'extra';
};

export type Quote = {
  lines: QuoteLine[];
  installCount: number;
  install: number;
  subtotal: number;
  vat: number;
  total: number;
  missing: QuoteLine[];
  bookName: string;
};

export const money = (n: number) =>
  '£' + n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function installCharge(n: number, s: Settings): number {
  return n <= 0 ? 0 : s.installFirst + s.installEach * (n - 1);
}

export function buildQuote(job: Job, s: Settings, bookName: string): Quote {
  const date = job.quoteDate || job.visitDate;
  const lines: QuoteLine[] = [];
  let installCount = 0;
  job.windows.forEach((w, i) => {
    const codes = codesOn(w);
    if (codes.some((c) => c.kind === 'window') || w.customerSupplied) installCount++;
    for (const { code, kind } of codes) {
      const list = priceOf(code, date);
      const over = w.prices[code];
      const supplied = kind === 'window' && w.customerSupplied;
      const unit = supplied ? 0 : over != null ? over : list;
      lines.push({
        key: `${w.id}:${code}`,
        windowId: w.id,
        code,
        description: `W${i + 1} ${w.room ? w.room + ': ' : ''}${describe(code, date) || code}${supplied ? ' (customer supplied)' : ''}`,
        qty: 1,
        unit,
        listUnit: list,
        overridden: over != null && !supplied,
        warn: isDiscontinued(code) ? 'Discontinued from 1 Feb 2027' : list == null && over == null ? 'Not in the price list: add a price' : undefined,
        kind,
      });
    }
    if (w.trim) {
      lines.push({ key: `${w.id}:trim`, windowId: w.id, description: `W${i + 1} uPVC finishing trim`, qty: 1, unit: s.trimPrice, listUnit: s.trimPrice, overridden: false, kind: 'trim' });
    }
  });
  const std = installCharge(installCount, s);
  const install = job.installOverride.trim() !== '' && !isNaN(Number(job.installOverride)) ? Number(job.installOverride) : std;
  if (installCount > 0 || install > 0) {
    lines.push({
      key: 'install',
      description: `Installation of ${installCount} roof window${installCount === 1 ? '' : 's'}`,
      qty: 1,
      unit: install,
      listUnit: std,
      overridden: install !== std,
      kind: 'install',
    });
  }
  for (const e of job.extras) {
    lines.push({ key: e.id, description: e.description || 'Extra', qty: 1, unit: e.amount, listUnit: e.amount, overridden: false, kind: 'extra' });
  }
  const subtotal = round2(lines.reduce((t, l) => t + (l.unit ?? 0) * l.qty, 0));
  const vat = round2(subtotal * s.vatRate);
  return {
    lines,
    installCount,
    install,
    subtotal,
    vat,
    total: round2(subtotal + vat),
    missing: lines.filter((l) => l.unit == null),
    bookName,
  };
}

/** 31 January following the quote date (VELUX bring in their price rise each February). */
export function validUntil(quoteDate: string): string {
  const y = Number((quoteDate || '').slice(0, 4)) || new Date().getFullYear();
  return `31 January ${y + 1}`;
}
