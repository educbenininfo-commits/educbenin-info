import { prismaMock } from '@/test-utils/prisma-mock';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/server/middleware/require-module-permission', () => ({
  requireModulePermission: vi.fn(),
}));
vi.mock('@/lib/server/middleware/rate-limit-by-userid', () => ({ enforceAdminRateLimit: vi.fn() }));
vi.mock('@/lib/server/auth', async () => {
  const actual = await vi.importActual<typeof import('@/lib/server/auth')>('@/lib/server/auth');
  return { ...actual, verifyCsrf: vi.fn() };
});
vi.mock('@/lib/server/admin/audit', () => ({
  logAdminAction: vi.fn().mockResolvedValue(undefined),
}));

import { requireModulePermission } from '@/lib/server/middleware/require-module-permission';
import { enforceAdminRateLimit } from '@/lib/server/middleware/rate-limit-by-userid';
import { verifyCsrf } from '@/lib/server/auth';
import { CATEGORIE_FSS_DES_ID } from '@/lib/server/schools/reference-ids';
import { logAdminAction } from '@/lib/server/admin/audit';
import { PATCH, POST } from './route';

const adminCtx = {
  user: { sub: 'admin_1', email: 'admin@test.local' },
  admin: { id: 'admin_1', email: 'admin@test.local', role: 'SUPERADMIN' as const },
};

function makePost(body: unknown, method = 'POST'): NextRequest {
  return new NextRequest('http://test/api/admin/tarifs', {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireModulePermission).mockResolvedValue(adminCtx as never);
  vi.mocked(enforceAdminRateLimit).mockResolvedValue(null);
  vi.mocked(verifyCsrf).mockReturnValue(null);
  prismaMock.categorie.findMany.mockResolvedValue([{ id: CATEGORIE_FSS_DES_ID }] as never);
  prismaMock.tarifBareme.create.mockResolvedValue({ id: 'bar_1' } as never);
  prismaMock.$transaction.mockImplementation((cb: unknown) =>
    (cb as (tx: typeof prismaMock) => Promise<unknown>)(prismaMock),
  );
});

describe('POST /api/admin/tarifs', () => {
  it('saves the per-specialty supplement and applies it to the D.E.S. category', async () => {
    const res = await POST(
      makePost({ mode: 'unique', montantUnique: 50000, supplementSpecialite: 30000 }),
    );

    expect(res.status).toBe(201);
    expect(prismaMock.tarifBareme.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ supplementSpecialite: 30000 }),
    });
    expect(prismaMock.categorie.update).toHaveBeenCalledWith({
      where: { id: CATEGORIE_FSS_DES_ID },
      data: { supplementSpecialite: 30000 },
    });
  });

  it('leaves the supplement untouched when the field is not sent', async () => {
    const res = await POST(makePost({ mode: 'unique', montantUnique: 50000 }));

    expect(res.status).toBe(201);
    expect(prismaMock.categorie.update).not.toHaveBeenCalled();
  });

  it('rejects a negative supplement', async () => {
    const res = await POST(
      makePost({ mode: 'unique', montantUnique: 50000, supplementSpecialite: -1 }),
    );
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/admin/tarifs', () => {
  const patch = (body: unknown) => PATCH(makePost(body, 'PATCH'));

  it('shows the prices on the public site and records who did it', async () => {
    const res = await patch({ pricesPublic: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ pricesPublic: true });
    expect(prismaMock.siteSettings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'public-prices' } }),
    );
    expect(logAdminAction).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'tarif.visibility_update',
        metadata: { pricesPublic: true },
      }),
    );
  });

  it('hides them again without touching the contact details row', async () => {
    const res = await patch({ pricesPublic: false });
    expect(res.status).toBe(200);
    expect(prismaMock.siteSettings.deleteMany).toHaveBeenCalledWith({
      where: { id: 'public-prices' },
    });
  });

  it('needs the right to manage prices', async () => {
    vi.mocked(requireModulePermission).mockResolvedValueOnce(
      NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 }) as never,
    );
    expect((await patch({ pricesPublic: true })).status).toBe(403);
    expect(requireModulePermission).toHaveBeenCalledWith(null, 'tarifs', 'manage');
    expect(prismaMock.siteSettings.upsert).not.toHaveBeenCalled();
  });

  it('refuses anything but yes or no', async () => {
    expect((await patch({ pricesPublic: 'oui' })).status).toBe(400);
  });
});
