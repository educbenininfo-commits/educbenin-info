import { prismaMock } from '@/test-utils/prisma-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
}));

import {
  cachedGetCategorieById,
  cachedGetEcoleBySlug,
  cachedListEcolesForGrid,
} from './public-cache';

const shown = (on: boolean) =>
  prismaMock.siteSettings.findUnique.mockResolvedValue(
    (on ? { id: 'public-prices' } : null) as never,
  );
const categorie = { id: 'c1', libelle: 'Licence', tarifDepart: 50000, supplementSpecialite: 25000 };

beforeEach(() => {
  prismaMock.categorie.findUnique.mockResolvedValue({
    ...categorie,
    piecesAFournir: [],
    ecole: { nom: 'FSS' },
  } as never);
  prismaMock.ecole.findMany.mockResolvedValue([
    { id: 'e1', nom: 'FSS', categories: [categorie] },
  ] as never);
});

describe('prices sent to the public pages', () => {
  it('are removed everywhere while hidden', async () => {
    shown(false);
    const c = await cachedGetCategorieById('c1');
    expect(c).toMatchObject({ tarifDepart: null, supplementSpecialite: null });
    expect((await cachedGetEcoleBySlug('fss'))?.categories[0]?.tarifDepart).toBeNull();
    expect((await cachedListEcolesForGrid())[0]?.categories[0]?.tarifDepart).toBeNull();
  });

  it('are kept when the team shows them', async () => {
    shown(true);
    const c = await cachedGetCategorieById('c1');
    expect(c).toMatchObject({ tarifDepart: 50000, supplementSpecialite: 25000 });
    expect((await cachedGetEcoleBySlug('fss'))?.categories[0]?.tarifDepart).toBe(50000);
    expect((await cachedListEcolesForGrid())[0]?.categories[0]?.tarifDepart).toBe(50000);
  });
});
