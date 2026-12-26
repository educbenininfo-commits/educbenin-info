// The four figures of the team's dashboard. Shared by the server (dashboard)
// and the Dossiers screen so both always agree.
export const LATE_AFTER_DAYS = 5;
const DAY = 86_400_000;

export interface QueueItem {
  stage: number;
  stageChangedAt: string | Date;
  correctionRequestedAt: string | Date | null;
}

const isOpen = (d: QueueItem) => d.stage >= 1 && d.stage <= 4;
const age = (d: QueueItem, now: Date) => now.getTime() - new Date(d.stageChangedAt).getTime();

export const isLate = (d: QueueItem, now = new Date()) =>
  isOpen(d) && age(d, now) > LATE_AFTER_DAYS * DAY;
/** Days beyond the 5 allowed, at least 1 once late. */
export const lateDays = (d: QueueItem, now = new Date()) =>
  Math.max(1, Math.floor(age(d, now) / DAY) - LATE_AFTER_DAYS);
export const isIncomplete = (d: QueueItem) => isOpen(d) && d.correctionRequestedAt !== null;
export const isToProcess = (d: QueueItem) => isOpen(d) && d.correctionRequestedAt === null;

export interface QueueCounts {
  aTraiter: number;
  enRetard: number;
  incomplets: number;
  traites: number;
}

export function queueCounts(items: QueueItem[], now = new Date()): QueueCounts {
  return {
    aTraiter: items.filter(isToProcess).length,
    enRetard: items.filter((d) => isLate(d, now)).length,
    incomplets: items.filter(isIncomplete).length,
    traites: items.filter((d) => d.stage === 5).length,
  };
}

export type DossierView = 'all' | 'a-traiter' | 'en-retard' | 'incomplets' | 1 | 2 | 3 | 4 | 5;

export function dossierView(raw: string | null): DossierView {
  if (raw === 'a-traiter' || raw === 'en-retard' || raw === 'incomplets') return raw;
  return raw && /^[1-5]$/.test(raw) ? (Number(raw) as 1 | 2 | 3 | 4 | 5) : 'all';
}

export function inView(d: QueueItem, view: DossierView): boolean {
  if (view === 'all') return true;
  if (view === 'a-traiter') return isToProcess(d);
  if (view === 'en-retard') return isLate(d);
  if (view === 'incomplets') return isIncomplete(d);
  return d.stage === view;
}
