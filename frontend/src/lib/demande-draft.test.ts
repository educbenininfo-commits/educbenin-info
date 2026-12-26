import { describe, it, expect } from 'vitest';
import { DRAFT_DAYS, hasContent, readDraft, EMPTY_DRAFT, type DemandeDraft } from './demande-draft';

const now = Date.UTC(2026, 11, 26);
const draft = (over: Partial<DemandeDraft> = {}): DemandeDraft => ({
  ...EMPTY_DRAFT,
  nom: 'EXEMPLE',
  savedAt: now - 1000,
  ...over,
});

describe('demande draft', () => {
  it('gives back a recent draft', () => {
    expect(readDraft(draft(), now)?.nom).toBe('EXEMPLE');
  });

  it('forgets a draft that is too old, so papers do not stay on a phone', () => {
    expect(readDraft(draft({ savedAt: now - (DRAFT_DAYS + 1) * 86_400_000 }), now)).toBeNull();
  });

  it('ignores anything that is not a draft', () => {
    for (const bad of [undefined, null, 'x', {}, { savedAt: 'hier' }])
      expect(readDraft(bad, now)).toBeNull();
  });

  it('completes a draft saved by an older version of the form', () => {
    const old: Record<string, unknown> = { ...draft() };
    delete old.photos;
    expect(readDraft(old, now)?.photos).toEqual([]);
  });

  it('does not keep an empty form', () => {
    expect(hasContent(EMPTY_DRAFT)).toBe(false);
    expect(hasContent(draft())).toBe(true);
    expect(hasContent({ ...EMPTY_DRAFT, choices: ['ANR'] })).toBe(true);
  });

  it('never stores the consents: they are given again before each send', () => {
    expect(Object.keys(EMPTY_DRAFT).join()).not.toMatch(/consent|check/i);
  });
});
