import { describe, it, expect } from 'vitest';
import {
  dossierView,
  isIncomplete,
  isLate,
  isToProcess,
  lateDays,
  queueCounts,
} from './dossier-queue';

const now = new Date('2026-12-26T12:00:00Z');
const d = (stage: number, daysAgo: number, correction = false) => ({
  stage,
  stageChangedAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
  correctionRequestedAt: correction ? now.toISOString() : null,
});

describe('dossier queue', () => {
  it('is late after 5 days without movement, only while open', () => {
    expect(isLate(d(1, 4.9), now)).toBe(false);
    expect(isLate(d(1, 5.1), now)).toBe(true);
    expect(isLate(d(5, 40), now)).toBe(false);
    expect(isLate(d(0, 40), now)).toBe(false);
    expect(lateDays(d(1, 9), now)).toBe(4);
  });

  it('separates what waits for the team from what waits for the candidate', () => {
    expect(isToProcess(d(2, 1))).toBe(true);
    expect(isToProcess(d(2, 1, true))).toBe(false);
    expect(isIncomplete(d(2, 1, true))).toBe(true);
    expect(isIncomplete(d(5, 1, true))).toBe(false);
  });

  it('counts the four figures of the dashboard', () => {
    expect(queueCounts([d(1, 9), d(3, 1), d(1, 1, true), d(5, 1), d(0, 9)], now)).toEqual({
      aTraiter: 2,
      enRetard: 1,
      incomplets: 1,
      traites: 1,
    });
  });

  it('reads the filter from the address, and falls back to everything', () => {
    expect(dossierView('en-retard')).toBe('en-retard');
    expect(dossierView('3')).toBe(3);
    expect(dossierView('9')).toBe('all');
    expect(dossierView(null)).toBe('all');
  });
});
