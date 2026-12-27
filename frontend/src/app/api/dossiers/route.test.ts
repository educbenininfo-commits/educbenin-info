import { prismaMock } from '@/test-utils/prisma-mock';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/server/dossiers/reference', () => ({
  generateReference: vi.fn().mockResolvedValue('EB-202609-001'),
}));
vi.mock('@/lib/server/upload/uploadPublicFile', () => ({
  validatePublicFile: vi.fn().mockResolvedValue({ ok: true }),
  uploadPublicFile: vi.fn(),
  CANDIDATE_DOCUMENT_MAX_BYTES: 5 * 1024 * 1024,
}));

import { POST } from './route';
import { generateReference } from '@/lib/server/dossiers/reference';
import { uploadPublicFile } from '@/lib/server/upload/uploadPublicFile';
import { ECOLE_FSS_ID, CATEGORIE_FSS_DES_ID } from '@/lib/server/schools/reference-ids';

const mockUploadPublicFile = vi.mocked(uploadPublicFile);

function pdfFile(): File {
  return new File([Buffer.from('%PDF-1.4')], 'dossier.pdf', { type: 'application/pdf' });
}

function makeForm(overrides: Record<string, string | File | string[]> = {}): FormData {
  const fd = new FormData();
  const base: Record<string, string | File | string[]> = {
    nom: 'AMOUSSOU',
    prenom: 'Koffi',
    whatsapp: '+22997000000',
    specialtyCodes: ['PED'],
    consent1: 'true',
    consent2: 'true',
    consent3: 'true',
    consent4: 'true',
    pdf: pdfFile(),
    ...overrides,
  };
  for (const [key, value] of Object.entries(base)) {
    if (Array.isArray(value)) {
      for (const v of value) fd.append(key, v);
    } else {
      fd.append(key, value);
    }
  }
  return fd;
}

function makeReq(form: FormData): NextRequest {
  return new NextRequest('http://test/api/dossiers', { method: 'POST', body: form });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(generateReference).mockResolvedValue('EB-202609-001');
  prismaMock.$transaction.mockImplementation((cb: unknown) => {
    if (typeof cb === 'function') {
      return (cb as (tx: typeof prismaMock) => unknown)(prismaMock) as Promise<unknown>;
    }
    return Promise.resolve(cb);
  });
  mockUploadPublicFile.mockResolvedValue({
    ok: true,
    path: 'dossiers/EB-202609-001/piece-jointe',
    bytes: 1234,
  });
});

describe('POST /api/dossiers', () => {
  it('creates a dossier, uploads the PDF, and returns the reference', async () => {
    prismaMock.dossier.create.mockResolvedValueOnce({
      id: 'dos_1',
      reference: 'EB-202609-001',
    } as never);
    prismaMock.dossier.update.mockResolvedValueOnce({} as never);

    const res = await POST(makeReq(makeForm()));

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ reference: 'EB-202609-001' });

    expect(prismaMock.dossier.create).toHaveBeenCalledWith({
      data: {
        montant: 0,
        reference: 'EB-202609-001',
        nom: 'AMOUSSOU',
        prenom: 'Koffi',
        whatsapp: '+22997000000',
        nationalite: null,
        specialtyCodes: ['PED'],
        ecoleId: ECOLE_FSS_ID,
        categorieId: CATEGORIE_FSS_DES_ID,
      },
    });
    expect(mockUploadPublicFile).toHaveBeenCalledWith(
      expect.any(File),
      'dossiers/EB-202609-001/piece-jointe',
      { maxBytes: 5 * 1024 * 1024 },
    );
    expect(prismaMock.dossier.update).toHaveBeenCalledWith({
      where: { id: 'dos_1' },
      data: {
        pieceJointeUrl: 'dossiers/EB-202609-001/piece-jointe',
      },
    });
  });

  it('leaves the amount to be set by the team while prices are hidden', async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValueOnce(null);
    prismaMock.categorie.findUnique.mockResolvedValueOnce({
      tarifDepart: 50000,
      supplementSpecialite: 25000,
    } as never);
    prismaMock.dossier.create.mockResolvedValueOnce({
      id: 'dos_4',
      reference: 'EB-202609-001',
    } as never);
    prismaMock.dossier.update.mockResolvedValueOnce({} as never);

    const res = await POST(makeReq(makeForm({ specialtyCodes: ['PED', 'CAR'] })));

    expect(res.status).toBe(201);
    const data = prismaMock.dossier.create.mock.calls[0]?.[0]?.data;
    expect(data).toMatchObject({ montant: 0 });
    expect(data).not.toHaveProperty('montantSupplement');
  });

  it("bills the category's price in force (Tarifs screen → Categorie.tarifDepart)", async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValueOnce({ id: 'public-prices' } as never);
    prismaMock.categorie.findUnique.mockResolvedValueOnce({ tarifDepart: 45000 } as never);
    prismaMock.dossier.create.mockResolvedValueOnce({
      id: 'dos_2',
      reference: 'EB-202609-001',
    } as never);
    prismaMock.dossier.update.mockResolvedValueOnce({} as never);

    const res = await POST(makeReq(makeForm()));

    expect(res.status).toBe(201);
    expect(prismaMock.dossier.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ categorieId: CATEGORIE_FSS_DES_ID, montant: 45000 }),
    });
  });

  it('adds the per-specialty supplement for each D.E.S. specialty after the first', async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValueOnce({ id: 'public-prices' } as never);
    prismaMock.categorie.findUnique.mockResolvedValueOnce({
      tarifDepart: 50000,
      supplementSpecialite: 25000,
    } as never);
    prismaMock.dossier.create.mockResolvedValueOnce({
      id: 'dos_3',
      reference: 'EB-202609-001',
    } as never);
    prismaMock.dossier.update.mockResolvedValueOnce({} as never);

    const res = await POST(makeReq(makeForm({ specialtyCodes: ['PED', 'CAR', 'BIO'] })));

    expect(res.status).toBe(201);
    expect(prismaMock.dossier.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ montant: 50000, montantSupplement: 50000 }),
    });
  });

  it('rejects an invalid WhatsApp format with 400 VALIDATION_FAILED', async () => {
    const res = await POST(makeReq(makeForm({ whatsapp: '0197000000' })));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('VALIDATION_FAILED');
    expect(prismaMock.dossier.create).not.toHaveBeenCalled();
  });

  it('rejects when a consent box is missing', async () => {
    const res = await POST(makeReq(makeForm({ consent3: 'false' })));
    expect(res.status).toBe(400);
    expect(prismaMock.dossier.create).not.toHaveBeenCalled();
  });

  it('rejects an unknown specialty code', async () => {
    const res = await POST(makeReq(makeForm({ specialtyCodes: ['XXX'] })));
    expect(res.status).toBe(400);
    expect(prismaMock.dossier.create).not.toHaveBeenCalled();
  });

  it('rejects a request with no PDF attached', async () => {
    const fd = makeForm();
    fd.delete('pdf');
    const res = await POST(makeReq(fd));
    expect(res.status).toBe(400);
    expect(prismaMock.dossier.create).not.toHaveBeenCalled();
  });

  it('propagates the upload helper error status/code', async () => {
    prismaMock.dossier.create.mockResolvedValueOnce({
      id: 'dos_1',
      reference: 'EB-202609-001',
    } as never);
    mockUploadPublicFile.mockResolvedValueOnce({
      ok: false,
      error: { code: 'STORAGE_NOT_CONFIGURED', status: 503 },
    });

    const res = await POST(makeReq(makeForm()));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe('STORAGE_NOT_CONFIGURED');
    expect(prismaMock.dossier.update).not.toHaveBeenCalled();
  });
});
