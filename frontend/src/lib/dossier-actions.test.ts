import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { DossierDetail } from './dossiers-data';
import { actionLabel, authSendButtonState } from './dossier-actions';

const d = (over: Partial<DossierDetail> = {}) => ({
  stage: 3 as DossierDetail['stage'],
  nationalite: 'TG',
  authSentAt: null,
  authSubmittedAt: null,
  ...over,
});

describe('authSendButtonState', () => {
  it('does not claim the authentication was handled when the form was never sent', () => {
    expect(authSendButtonState(d()).label).toBe('Authentification non demandée');
    expect(authSendButtonState(d({ authSentAt: '2026-10-01' })).label).toBe(
      'Authentification déjà traitée',
    );
  });
  it('is enabled at stage 2 and hidden for a Béninois', () => {
    expect(authSendButtonState(d({ stage: 2 }))).toMatchObject({ enabled: true, hidden: false });
    expect(authSendButtonState(d({ nationalite: 'BJ' })).hidden).toBe(true);
  });
});

describe('actionLabel', () => {
  it('has a French label for every dossier action the server logs', () => {
    const root = path.resolve(__dirname, '../app/api/admin/dossiers');
    const logged = new Set<string>();
    for (const f of fs.readdirSync(root, { recursive: true }) as string[]) {
      if (!f.endsWith('route.ts')) continue;
      const src = fs.readFileSync(path.join(root, f), 'utf8');
      for (const m of src.matchAll(/'(dossier\.[a-z_]+)'/g)) logged.add(m[1]!);
    }
    expect(logged.size).toBeGreaterThan(8);
    for (const a of logged) expect(actionLabel(a), a).not.toMatch(/[._]/);
  });
  it('falls back to a neutral label for an unknown action', () => {
    expect(actionLabel('dossier.future_thing')).toBe('Autre action');
  });
});
