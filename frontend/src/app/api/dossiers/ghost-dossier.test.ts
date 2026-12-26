// A refused PDF must never leave a dossier behind (it used to be created
// first, then kept without attachment and counted in the billed amounts).
import { prismaMock } from '@/test-utils/prisma-mock';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/server/dossiers/reference', () => ({
  generateReference: vi.fn().mockResolvedValue('EB-122026-001'),
}));
vi.mock('@/lib/server/upload/supabase-storage-client', () => ({ uploadBuffer: vi.fn() }));

import { POST } from './route';
import { uploadBuffer } from '@/lib/server/upload/supabase-storage-client';

function makeReq(pdf: File): NextRequest {
  const fd = new FormData();
  for (const [k, v] of Object.entries({
    nom: 'AMOUSSOU',
    prenom: 'Koffi',
    whatsapp: '+22997000000',
    specialtyCodes: 'PED',
    consent1: 'true',
    consent2: 'true',
    consent3: 'true',
    consent4: 'true',
  })) {
    fd.append(k, v);
  }
  fd.append('pdf', pdf);
  return new NextRequest('http://test/api/dossiers', { method: 'POST', body: fd });
}
const pdf = (content: string | Uint8Array<ArrayBuffer>, type = 'application/pdf') =>
  new File([content], 'dossier.pdf', { type });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_URL', 'http://storage.test');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test');
  vi.stubEnv('UPLOAD_ALLOWED_MIME', 'application/pdf');
  prismaMock.$transaction.mockImplementation(((cb: (tx: typeof prismaMock) => unknown) =>
    cb(prismaMock)) as never);
  prismaMock.dossier.create.mockResolvedValue({ id: 'dos_1', reference: 'EB-122026-001' } as never);
});

describe('POST /api/dossiers — no ghost dossier', () => {
  it.each([
    ['a file that is not a PDF', pdf('<html></html>', 'text/html'), 415],
    ['a fake PDF', pdf(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 0])), 415],
    ['a file over 5 MB', pdf(new Uint8Array(5 * 1024 * 1024 + 1)), 413],
  ])('creates nothing for %s', async (_label, file, status) => {
    const res = await POST(makeReq(file));
    expect(res.status).toBe(status);
    expect(prismaMock.dossier.create).not.toHaveBeenCalled();
  });

  it('removes the dossier when the storage fails after creation', async () => {
    vi.mocked(uploadBuffer).mockRejectedValueOnce(new Error('storage down'));
    const res = await POST(makeReq(pdf('%PDF-1.4 test')));
    expect(res.status).toBe(502);
    expect(prismaMock.dossier.delete).toHaveBeenCalledWith({ where: { id: 'dos_1' } });
  });
});
