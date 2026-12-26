// The "Dossiers" / "Dossiers rejetés" levels set on the Comptes admin screen
// must be enforced by every dossier route, not just displayed.
import { prismaMock } from '@/test-utils/prisma-mock';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/server/middleware', () => ({ requireAdmin: vi.fn(), requireSuperadmin: vi.fn() }));
vi.mock('@/lib/server/middleware/rate-limit-by-userid', () => ({
  enforceAdminRateLimit: vi.fn().mockResolvedValue(null),
}));
vi.mock('@/lib/server/auth', () => ({ verifyCsrf: vi.fn(() => null) }));
vi.mock('@/lib/server/admin/audit', () => ({ logAdminAction: vi.fn() }));
vi.mock('@/lib/server/dossiers/resolve-file-urls', () => ({
  withSignedFileUrls: vi.fn(async (d: unknown) => d),
}));
vi.mock('@/lib/server/upload/uploadPublicFile', () => ({
  uploadPublicFile: vi.fn().mockResolvedValue({ ok: true, path: 'p', bytes: 1 }),
}));
vi.mock('@/lib/server/upload/supabase-storage-client', () => ({ deleteObject: vi.fn() }));

import { requireAdmin } from '@/lib/server/middleware';
import * as list from './route';
import * as summary from './summary/route';
import * as detail from './[id]/route';
import * as advance from './[id]/advance/route';
import * as retreat from './[id]/retreat/route';
import * as reject from './[id]/reject/route';
import * as restore from './[id]/restore/route';
import * as edit from './[id]/edit/route';
import * as comments from './[id]/comments/route';
import * as recepisse from './[id]/recepisse/route';
import * as authSend from './[id]/auth-send/route';
import * as sendCorrection from './[id]/send-correction/route';

type Level = 'none' | 'read' | 'manage';
const ctx = { params: Promise.resolve({ id: 'd1' }) };
const req = (method: string, body?: unknown, qs = '') =>
  new NextRequest(`http://test/api/admin/dossiers${qs}`, {
    method,
    ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }),
  });

function as(
  role: 'ADMIN' | 'SUPERADMIN',
  dossiers: Level | null,
  dossiersRejetes: Level | null = dossiers,
) {
  const user = { sub: 'a1', email: 'a1@test.local' };
  vi.mocked(requireAdmin).mockResolvedValue({
    user,
    admin: { id: 'a1', email: user.email, role },
  });
  prismaMock.user.findUnique.mockResolvedValue({
    modulePermissions: dossiers === null ? null : { dossiers, dossiersRejetes },
  } as never);
}

function atStage(stage: number) {
  prismaMock.dossier.findUnique.mockResolvedValue({
    id: 'd1',
    reference: 'EB-122026-001',
    stage,
    nationalite: 'France',
    montant: 1000,
    montantSupplement: null,
    recepisseUploaded: false,
    comments: [],
  } as never);
}

function fileForm() {
  const f = new FormData();
  f.append('file', new File(['%PDF-1.4'], 'r.pdf', { type: 'application/pdf' }));
  return f;
}

// [name, stage of the dossier, call]
const writes: [string, number, () => Promise<Response>][] = [
  ['advance', 1, () => advance.POST(req('POST'), ctx)],
  ['retreat', 2, () => retreat.POST(req('POST'), ctx)],
  ['reject', 1, () => reject.POST(req('POST', { motif: 'x' }), ctx)],
  ['edit', 1, () => edit.PATCH(req('PATCH', { nom: 'X' }), ctx)],
  ['payment', 1, () => detail.PATCH(req('PATCH', { paye: 10 }), ctx)],
  ['comments', 1, () => comments.POST(req('POST', { type: 'public', text: 'x' }), ctx)],
  ['recepisse', 4, () => recepisse.POST(req('POST', fileForm()), ctx)],
  ['auth-send', 2, () => authSend.POST(req('POST'), ctx)],
  ['send-correction', 1, () => sendCorrection.POST(req('POST'), ctx)],
];

beforeEach(() => {
  prismaMock.dossier.findMany.mockResolvedValue([] as never);
  prismaMock.adminAction.findMany.mockResolvedValue([] as never);
  vi.mocked(prismaMock.dossier.groupBy).mockResolvedValue([] as never);
  prismaMock.ecole.findMany.mockResolvedValue([] as never);
  prismaMock.dossier.update.mockResolvedValue({ id: 'd1', comments: [] } as never);
  prismaMock.dossierComment.create.mockResolvedValue({ id: 'c1' } as never);
});

describe('writes need "manage"', () => {
  describe.each(writes)('%s', (_name, stage, call) => {
    it.each<Level | null>([null, 'none', 'read'])('403 with level %s', async (level) => {
      as('ADMIN', level);
      atStage(stage);
      const res = await call();
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: 'MODULE_PERMISSION_REQUIRED' });
      expect(prismaMock.dossier.update).not.toHaveBeenCalled();
      expect(prismaMock.dossierComment.create).not.toHaveBeenCalled();
    });

    it('allowed with manage', async () => {
      as('ADMIN', 'manage', 'none');
      atStage(stage);
      expect((await call()).status).toBeLessThan(300);
    });
  });
});

describe('reads need "read"', () => {
  it.each<[string, () => Promise<Response>]>([
    ['list', () => list.GET(req('GET'))],
    ['summary', () => summary.GET(req('GET'))],
    ['detail', () => detail.GET(req('GET'), ctx)],
  ])('%s: 403 with none, 200 with read, 200 for SUPERADMIN', async (_name, call) => {
    atStage(1);
    as('ADMIN', 'none', 'manage');
    expect((await call()).status).toBe(403);
    as('ADMIN', 'read', 'none');
    expect((await call()).status).toBe(200);
    as('SUPERADMIN', null);
    expect((await call()).status).toBe(200);
  });
});

describe('a rejected dossier follows "Dossiers rejetés"', () => {
  it.each<[string, () => Promise<Response>]>([
    ['list', () => list.GET(req('GET', undefined, '?stage=0'))],
    ['detail', () => detail.GET(req('GET'), ctx)],
  ])('%s', async (_name, call) => {
    atStage(0);
    as('ADMIN', 'manage', 'none');
    expect((await call()).status).toBe(403);
    as('ADMIN', 'none', 'read');
    expect((await call()).status).toBe(200);
  });

  it('restore', async () => {
    atStage(0);
    as('ADMIN', 'manage', 'read');
    expect((await restore.POST(req('POST'), ctx)).status).toBe(403);
    expect(prismaMock.dossier.update).not.toHaveBeenCalled();
    as('ADMIN', 'none', 'manage');
    expect((await restore.POST(req('POST'), ctx)).status).toBe(200);
  });
});
