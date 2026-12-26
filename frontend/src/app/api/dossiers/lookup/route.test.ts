import { prismaMock } from '@/test-utils/prisma-mock';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/server/upload/supabase-storage-client', () => ({
  signedUrl: vi.fn((path: string | null) =>
    Promise.resolve(path ? `https://signed.test/${path}` : null),
  ),
}));

import { GET } from './route';

function makeReq(qs: string): NextRequest {
  return new NextRequest(`http://test/api/dossiers/lookup?${qs}`, { method: 'GET' });
}

beforeEach(() => {
  // No vi.clearAllMocks() call needed here — prismaMock's own beforeEach
  // (registered in @/test-utils/prisma-mock) already resets it.
});

describe('GET /api/dossiers/lookup', () => {
  it('returns the public-safe subset for a matching reference+whatsapp pair', async () => {
    prismaMock.dossier.findFirst.mockResolvedValueOnce({
      reference: 'EB-202609-001',
      stage: 3,
      motifRejet: null,
      ficheUploaded: false,
      recepisseUploaded: false,
      recepisseUrl: null,
      createdAt: new Date('2026-09-01T08:00:00Z'),
      stageChangedAt: new Date('2026-09-03T08:00:00Z'),
      correctionRequestedAt: null,
      correctionToken: 'secret-token',
      categorie: { libelle: 'Master', libelleCourt: null },
      comments: [],
    } as never);

    const res = await GET(makeReq('reference=EB-202609-001&whatsapp=%2B229+97+00+00+00'));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      reference: 'EB-202609-001',
      stage: 3,
      motifRejet: null,
      ficheUploaded: false,
      recepisseUrl: null,
      comments: [],
      ecoleNom: null,
      authStatus: 'todo',
      receivedAt: '2026-09-01T08:00:00.000Z',
      stageChangedAt: '2026-09-03T08:00:00.000Z',
      // Only that a correction is awaited: never the link, which opens the form.
      correctionRequestedAt: null,
      programme: 'Master',
    });
    expect(prismaMock.dossier.findFirst).toHaveBeenCalledWith({
      where: { reference: 'EB-202609-001', whatsapp: '+229 97 00 00 00' },
      select: expect.objectContaining({ stage: true }),
    });
  });

  it('finds the dossier whatever the case of the reference', async () => {
    prismaMock.dossier.findFirst.mockResolvedValueOnce(null);
    await GET(makeReq('reference=eb-202609-001&whatsapp=%2B229+97+00+00+00'));
    expect(prismaMock.dossier.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { reference: 'EB-202609-001', whatsapp: '+229 97 00 00 00' },
      }),
    );
  });

  it.each([
    [{ nationalite: 'BJ', stage: 3 }, 'skipped'],
    [{ nationalite: 'BJ', stage: 2 }, 'todo'],
    [{ nationalite: 'TG', stage: 2 }, 'todo'],
    [{ nationalite: 'TG', stage: 2, authSentAt: new Date() }, 'sent'],
    [
      { nationalite: 'TG', stage: 2, authSentAt: new Date(), authSubmittedAt: new Date() },
      'submitted',
    ],
  ])('reports the school and authentication status for %o', async (over, authStatus) => {
    prismaMock.dossier.findFirst.mockResolvedValueOnce({
      reference: 'EB-202609-001',
      comments: [],
      createdAt: new Date(),
      stageChangedAt: new Date(),
      ecole: { nom: 'INMeS' },
      ...over,
    } as never);
    const body = await (
      await GET(makeReq('reference=EB-202609-001&whatsapp=%2B229+97+00+00+00'))
    ).json();
    expect(body).toMatchObject({ ecoleNom: 'INMeS', authStatus });
    expect(body).not.toHaveProperty('nationalite');
  });

  it('returns motifRejet only when stage is 0', async () => {
    prismaMock.dossier.findFirst.mockResolvedValueOnce({
      reference: 'EB-202609-002',
      stage: 0,
      motifRejet: 'Pièces manquantes',
      ficheUploaded: false,
      recepisseUploaded: false,
      recepisseUrl: null,
      comments: [],
    } as never);

    const res = await GET(makeReq('reference=EB-202609-002&whatsapp=%2B229+97+00+00+00'));
    expect((await res.json()).motifRejet).toBe('Pièces manquantes');
  });

  it('returns a freshly signed recepisseUrl only when stage is 5 and the récépissé was uploaded', async () => {
    prismaMock.dossier.findFirst.mockResolvedValueOnce({
      reference: 'EB-202609-003',
      stage: 5,
      motifRejet: null,
      ficheUploaded: true,
      recepisseUploaded: true,
      recepisseUrl: 'dossiers/x/recepisse',
      comments: [],
    } as never);

    const res = await GET(makeReq('reference=EB-202609-003&whatsapp=%2B229+97+00+00+00'));
    expect((await res.json()).recepisseUrl).toBe('https://signed.test/dossiers/x/recepisse');
  });

  it('returns generic 404 on no match, without hinting which field was wrong', async () => {
    prismaMock.dossier.findFirst.mockResolvedValueOnce(null);
    const res = await GET(makeReq('reference=EB-202609-999&whatsapp=%2B229+00+00+00+00'));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'NOT_FOUND', message: 'Dossier introuvable.' });
  });

  it('returns 400 when reference or whatsapp query param is missing', async () => {
    const res = await GET(makeReq('reference=EB-202609-001'));
    expect(res.status).toBe(400);
    expect(prismaMock.dossier.findFirst).not.toHaveBeenCalled();
  });
});
