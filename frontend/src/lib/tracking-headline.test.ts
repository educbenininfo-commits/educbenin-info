import { describe, it, expect } from 'vitest';
import { trackingHeadline } from './tracking-headline';

const h = (over: Partial<Parameters<typeof trackingHeadline>[0]> = {}) =>
  trackingHeadline({
    stage: 1,
    authStatus: 'skipped',
    ficheUploaded: false,
    correctionRequestedAt: null,
    recepisseUrl: null,
    ...over,
  });

describe('trackingHeadline: says first whose turn it is', () => {
  it('asks for the correction before anything else', () => {
    expect(h({ correctionRequestedAt: '2026-12-24' })).toMatchObject({ turn: 'candidat' });
    expect(h({ correctionRequestedAt: '2026-12-24' }).title).toMatch(/corriger/);
  });
  it('ignores an old correction once the dossier is deposited', () => {
    expect(h({ stage: 5, correctionRequestedAt: 'x' }).title).toMatch(/déposé/);
  });
  it('says when the candidate has something to do', () => {
    expect(h({ stage: 0 }).turn).toBe('candidat');
    expect(h({ stage: 2, authStatus: 'sent' }).turn).toBe('candidat');
    expect(h({ stage: 3 }).turn).toBe('candidat');
  });
  it('says there is nothing to do when the team is working', () => {
    for (const o of [
      { stage: 1 },
      { stage: 2, authStatus: 'todo' as const },
      { stage: 2, authStatus: 'submitted' as const },
      { stage: 3, ficheUploaded: true },
      { stage: 4 },
    ]) {
      expect(h(o).turn).toBe('equipe');
      expect(h(o).text).toMatch(/rien à faire/);
    }
  });
  it('only announces the proof when it can be downloaded', () => {
    expect(h({ stage: 5 }).text).not.toMatch(/télécharg/);
    expect(h({ stage: 5, recepisseUrl: 'u' }).text).toMatch(/télécharg/);
  });
});
