import { describe, it, expect } from 'vitest';
import { ecoleSlug, ecoleDescription, isEcoleSlugAvailable } from './ecole-display';

describe('ecoleSlug', () => {
  it.each([
    ['FSS', 'fss'],
    ['INMeS', 'inmes'],
    ['ENEAM Test', 'eneam-test'],
    ["École d'Économie", 'ecole-d-economie'],
  ])('%s → %s', (nom, slug) => expect(ecoleSlug(nom)).toBe(slug));
});

describe('isEcoleSlugAvailable', () => {
  it('refuses a duplicate, an existing page of the site, and an empty address', () => {
    expect(isEcoleSlugAvailable('eneam', ['FSS'])).toBe(true);
    expect(isEcoleSlugAvailable('fss', ['FSS'])).toBe(false);
    expect(isEcoleSlugAvailable('Contact', ['FSS'])).toBe(false);
    expect(isEcoleSlugAvailable('???', ['FSS'])).toBe(false);
  });
});

describe('ecoleDescription', () => {
  it('does not print a lone dot for a school without programmes', () => {
    expect(ecoleDescription('ENEAM', [])).toBe('Filières bientôt disponibles.');
  });
});
