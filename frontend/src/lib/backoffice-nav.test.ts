import { describe, it, expect } from 'vitest';
import { isScreenAllowed, visibleNav } from './backoffice-nav';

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

  it('hides the other screens whose module is closed to the member', () => {
    const none = keys({ role: 'ADMIN', modulePermissions: grid('read', 'read') });
    expect(none).not.toEqual(expect.arrayContaining(['tarifs']));
    expect(none).not.toEqual(expect.arrayContaining(['ecole-whatsapp']));
    expect(none).not.toEqual(expect.arrayContaining(['comptes']));
    const tarifs = { ...grid('none', 'none'), tarifs: 'read' as const };
    expect(keys({ role: 'ADMIN', modulePermissions: tarifs })).toContain('tarifs');
  });

  it('refuses a hidden screen opened by its address, and leaves the others open', () => {
    const viewer = { role: 'ADMIN' as const, modulePermissions: grid('read', 'none') };
    expect(isScreenAllowed(viewer, '/admin/tarifs')).toBe(false);
    expect(isScreenAllowed(viewer, '/admin/dossiers-rejetes')).toBe(false);
    expect(isScreenAllowed(viewer, '/admin/connexions')).toBe(false);
    expect(isScreenAllowed(viewer, '/admin/dossiers')).toBe(true);
    expect(isScreenAllowed(viewer, '/admin/parametres')).toBe(true);
    expect(isScreenAllowed({ role: 'SUPERADMIN' }, '/admin/tarifs')).toBe(true);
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
