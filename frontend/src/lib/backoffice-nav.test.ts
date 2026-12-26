import { describe, it, expect } from 'vitest';
import { visibleNav } from './backoffice-nav';

const keys = (a: Parameters<typeof visibleNav>[0]) => visibleNav(a).map((i) => i.key);
const grid = (dossiers: 'none' | 'read', dossiersRejetes: 'none' | 'read') => ({
  dossiers,
  dossiersRejetes,
  specialites: 'none' as const,
  tarifs: 'none' as const,
  comptesAdmin: 'none' as const,
});

describe('visibleNav', () => {
  it('hides the dossier screens an ADMIN has no access to', () => {
    expect(keys({ role: 'ADMIN', modulePermissions: grid('none', 'read') })).not.toContain(
      'dossiers',
    );
    expect(keys({ role: 'ADMIN', modulePermissions: grid('none', 'read') })).toContain('rejetes');
    expect(keys({ role: 'ADMIN', modulePermissions: null })).not.toContain('dossiers');
  });

  it('shows everything to a SUPERADMIN, and Connexions to nobody else', () => {
    expect(keys({ role: 'SUPERADMIN', modulePermissions: null })).toEqual(
      expect.arrayContaining(['dossiers', 'rejetes', 'connexions']),
    );
    expect(keys({ role: 'ADMIN', modulePermissions: grid('read', 'read') })).not.toContain(
      'connexions',
    );
  });
});
