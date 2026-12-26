// Texts that depend on back-office data must not be typed in the pages.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

describe('public texts', () => {
  it.each([
    'app/page.tsx',
    'app/layout.tsx',
    'app/fss/page.tsx',
    'components/backoffice/ecole-whatsapp/EcoleWhatsappList.tsx',
  ])('%s has no frozen count or school year', (p) => {
    expect(read(p)).not.toMatch(
      /Deux établissements|Quatre catégories|27 spécialités|20\d\d-20\d\d/,
    );
  });

  it('shows an example reference in the real EB-MMAAAA-NNN format', () => {
    const refs = read('app/page.tsx').match(/EB-\d+-\d+/g) ?? [];
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r).toMatch(/^EB-(0[1-9]|1[0-2])20\d\d-\d{3}$/);
  });

  it('shows the error page in French, without the technical message', () => {
    const src = read('app/error.tsx');
    expect(src).not.toMatch(/Something went wrong|Try again|\{error\.message\}/);
    expect(src).toContain('Réessayer');
  });

  it('never sends anyone to /login, which does not exist', () => {
    for (const p of [
      '../middleware.ts',
      'contexts/AuthContext.tsx',
      'app/api/auth/refresh-and-return/route.ts',
      'app/auth/error/page.tsx',
    ])
      expect(read(p), p).not.toMatch(/['"]\/login['"]/);
  });
});
