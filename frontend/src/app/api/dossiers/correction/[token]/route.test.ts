import { prismaMock } from '@/test-utils/prisma-mock';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

import { GET, POST } from './route';

const ctx = { params: Promise.resolve({ token: 'tok' }) };
const dossier = (over: Record<string, unknown> = {}) => ({
  id: 'd1',
  reference: 'EB-122026-012',
  stage: 1,
  correctionTokenExpiresAt: new Date(Date.now() + 60_000),
  correctionRequestedAt: new Date(),
  motifRejet: null,
  comments: [],
  nom: 'A',
  prenom: 'B',
  whatsapp: '+2290197000006',
  nationalite: null,
  specialtyCodes: [],
  filiereId: 'fil-1',
  categorieId: 'cat-inmes-cycle1',
  categorie: {
    libelle: 'Cycle I',
    filieres: [
      { id: 'fil-1', nom: 'Sciences Infirmières' },
      { id: 'fil-2', nom: 'Obstétrique' },
    ],
  },
  ...over,
});
function post(fields: Record<string, string>): NextRequest {
  const fd = new FormData();
  for (const [k, v] of Object.entries({
    nom: 'A',
    prenom: 'B',
    whatsapp: '+2290197000006',
    ...fields,
  }))
    fd.append(k, v);
  return new NextRequest('http://test/x', { method: 'POST', body: fd });
}

beforeEach(() => vi.clearAllMocks());

describe('/api/dossiers/correction/[token]', () => {
  it('GET tells the form which filières to offer outside D.E.S.', async () => {
    prismaMock.dossier.findUnique.mockResolvedValueOnce(dossier() as never);
    const body = await (await GET(new NextRequest('http://test/x'), ctx)).json();
    expect(body.prefill).toMatchObject({
      isDes: false,
      filiereId: 'fil-1',
      filieres: [{ id: 'fil-1' }, { id: 'fil-2' }],
    });
  });

  it('accepts a non-D.E.S. correction with a filière and never writes a specialty', async () => {
    prismaMock.dossier.findUnique.mockResolvedValueOnce(dossier() as never);
    const res = await POST(post({ filiereId: 'fil-2', specialtyCodes: 'NEU' }), ctx);
    expect(res.status).toBe(200);
    const data = prismaMock.dossier.update.mock.calls[0]![0].data;
    expect(data).toMatchObject({ filiereId: 'fil-2', correctionRequestedAt: null });
    expect(data).not.toHaveProperty('specialtyCodes');
  });

  it('closes the link once the correction was sent', async () => {
    const used = dossier({ correctionRequestedAt: null });
    prismaMock.dossier.findUnique.mockResolvedValueOnce(used as never);
    expect(await (await GET(new NextRequest('http://test/x'), ctx)).json()).toEqual({
      valid: false,
      reason: 'already-submitted',
    });
    prismaMock.dossier.findUnique.mockResolvedValueOnce(used as never);
    const res = await POST(post({ filiereId: 'fil-2' }), ctx);
    expect(res.status).toBe(409);
    expect(prismaMock.dossier.update).not.toHaveBeenCalled();
  });

  it('GET recalls what has to be corrected, public comments only', async () => {
    prismaMock.dossier.findUnique.mockResolvedValueOnce(
      dossier({ motifRejet: 'Acte illisible', comments: [{ id: 'c1', text: 'Refaire' }] }) as never,
    );
    const body = await (await GET(new NextRequest('http://test/x'), ctx)).json();
    expect(body.prefill).toMatchObject({
      motif: 'Acte illisible',
      comments: [{ id: 'c1', text: 'Refaire' }],
    });
    expect(prismaMock.dossier.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          comments: expect.objectContaining({ where: { type: 'public' } }),
        }),
      }),
    );
  });

  it('rejects a filière from another category', async () => {
    prismaMock.dossier.findUnique.mockResolvedValueOnce(dossier() as never);
    const res = await POST(post({ filiereId: 'other' }), ctx);
    expect(res.status).toBe(400);
    expect(prismaMock.dossier.update).not.toHaveBeenCalled();
  });

  it('still requires a specialty for a D.E.S. dossier', async () => {
    const des = dossier({ categorieId: 'cat-fss-des', filiereId: null, specialtyCodes: ['CAR'] });
    prismaMock.dossier.findUnique.mockResolvedValueOnce(des as never);
    expect((await POST(post({}), ctx)).status).toBe(400);
    prismaMock.dossier.findUnique.mockResolvedValueOnce(des as never);
    expect((await POST(post({ specialtyCodes: 'PED' }), ctx)).status).toBe(200);
  });
});
