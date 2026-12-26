import { describe, it, expect } from 'vitest';
import { normalizeReference } from './dossier-reference';

describe('normalizeReference', () => {
  it('accepts lowercase and stray spaces', () => {
    expect(normalizeReference('  eb-092026-001 ')).toBe('EB-092026-001');
    expect(normalizeReference('EB - 092026 - 001')).toBe('EB-092026-001');
  });
});
