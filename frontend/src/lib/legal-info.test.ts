import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LEGAL_INFO, publisherLine } from './legal-info';

const SRC = path.resolve(__dirname, '..');

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return sources(p);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
}

const files = sources(SRC).map((p) => ({
  name: path.relative(SRC, p).replaceAll('\\', '/'),
  text: fs.readFileSync(p, 'utf8'),
}));

describe('official publisher details', () => {
  it('copies the registration details exactly as given', () => {
    expect(LEGAL_INFO.publisher).toEqual({
      name: 'MERRUDIT',
      legalForm: 'entreprise individuelle',
      owner: 'LISSANON Vedonan Horace Peren',
      publicationDirector: 'Horace LISSANON',
      rccm: 'RB/ABC/23 A 92359',
      rccmRegistry: 'Tribunal de commerce de Cotonou',
      ifu: '0202346090048',
      address:
        'Maison Padonou Bernard LISSANON, parcelle C/SB, Womey Centre (Marché Womey), Godomey, Abomey-Calavi, Atlantique, Bénin',
      phone: '+229 67 91 36 45',
      email: 'lissanonpren@gmail.com',
      dataEmail: 'lissanonpren@gmail.com',
    });
  });

  it('names the publisher in one line', () => {
    expect(publisherLine()).toBe('Educ Bénin, édité par MERRUDIT');
  });

  it.each(['RB/ABC/23', '0202346090048', '67 91 36 45', 'Padonou'])(
    'keeps "%s" in the single settings file',
    (value) => {
      const holders = files.filter((f) => f.text.includes(value)).map((f) => f.name);
      expect(holders).toEqual(['lib/legal-info.ts']);
    },
  );

  it('never leaves a placeholder that visitors could read', () => {
    const shown = files.filter((f) => {
      const withoutComments = f.text.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      return /\[À COMPL[ÉE]TER|proposition à valider/i.test(withoutComments);
    });
    expect(shown.map((f) => f.name)).toEqual([]);
  });
});
