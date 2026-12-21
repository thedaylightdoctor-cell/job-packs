import type { Status } from './types';

export const STATUSES: { key: Status; label: string }[] = [
  { key: 'survey', label: 'Surveyed' },
  { key: 'quoted', label: 'Quoted' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'booked', label: 'Booked' },
  { key: 'done', label: 'Complete' },
];

export function statusStyle(s: Status): { label: string; bg: string; fg: string } {
  const label = STATUSES.find((x) => x.key === s)?.label || 'Surveyed';
  switch (s) {
    case 'quoted': return { label, bg: '#e1eef8', fg: '#2a6f9e' };
    case 'accepted': return { label, bg: '#efe6fb', fg: '#6a3fb3' };
    case 'booked': return { label, bg: '#e2f3ea', fg: '#22805a' };
    case 'done': return { label, bg: '#eceff1', fg: '#5a6c78' };
    default: return { label, bg: '#fff4d6', fg: '#a86a00' };
  }
}
