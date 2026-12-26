import { prismaMock } from '@/test-utils/prisma-mock';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/server/middleware', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/server/middleware/rate-limit-by-userid', () => ({ enforceAdminRateLimit: vi.fn() }));

import { requireAdmin } from '@/lib/server/middleware';
import { enforceAdminRateLimit } from '@/lib/server/middleware/rate-limit-by-userid';
import { GET } from './route';
import { seedAdmin } from '@/test-utils/admin-fixtures';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockRateLimit = vi.mocked(enforceAdminRateLimit);
const adminUser = seedAdmin({ id: 'admin_1', email: 'admin@test.local' });
const adminCtx = {
  user: { sub: adminUser.id, email: adminUser.email },
  admin: { id: adminUser.id, email: adminUser.email, role: 'ADMIN' as const },
};

function makeReq(): NextRequest {
  return new NextRequest('http://test/api/admin/dossiers/summary', { method: 'GET' });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireAdmin.mockResolvedValue(adminCtx);
  prismaMock.user.findUnique.mockResolvedValue({
    modulePermissions: { dossiers: 'manage', dossiersRejetes: 'manage' },
  } as never);
  mockRateLimit.mockResolvedValue(null);
  // Finance queries (6-month window + open dossiers) default to no rows.
  prismaMock.dossier.findMany.mockResolvedValue([] as never);
  prismaMock.adminAction.findMany.mockResolvedValue([] as never);
});

describe('GET /api/admin/dossiers/summary', () => {
  it('returns real finance figures computed from dossier payment fields', async () => {
    vi.mocked(prismaMock.dossier.groupBy).mockResolvedValueOnce([] as never);
    prismaMock.dossier.findMany.mockResolvedValueOnce([] as never); // enAttente
    prismaMock.dossier.findMany.mockResolvedValueOnce([] as never); // recent window
    const row = {
      stage: 2,
      montant: 50000,
      montantSupplement: null,
      paye: 20000,
      moyen: 'Mobile Money',
      createdAt: new Date(),
    };
    prismaMock.dossier.findMany.mockResolvedValueOnce([row] as never); // finance window
    prismaMock.dossier.findMany.mockResolvedValueOnce([row] as never); // open dossiers

    const res = await GET(makeReq());
    const body = (await res.json()) as {
      finance: { totalFacture: number; totalEncaisse: number; reste: number };
    };
    expect(body.finance).toMatchObject({ totalFacture: 50000, totalEncaisse: 20000, reste: 30000 });
  });

  it('returns KPI counts for all 6 stages, defaulting missing stages to 0', async () => {
    vi.mocked(prismaMock.dossier.groupBy).mockResolvedValueOnce([
      { stage: 1, _count: { _all: 24 } },
      { stage: 5, _count: { _all: 58 } },
    ] as never);
    prismaMock.dossier.findMany.mockResolvedValueOnce([] as never); // enAttente
    prismaMock.dossier.findMany.mockResolvedValueOnce([] as never); // recent window

    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { kpis: Record<string, number> };
    expect(body.kpis).toEqual({ '0': 0, '1': 24, '2': 0, '3': 0, '4': 0, '5': 58 });
  });

  it('queries enAttente with stage 1-4 + stageChangedAt older than 5 days, oldest first', async () => {
    vi.mocked(prismaMock.dossier.groupBy).mockResolvedValueOnce([] as never);
    prismaMock.dossier.findMany.mockResolvedValueOnce([] as never);
    prismaMock.dossier.findMany.mockResolvedValueOnce([] as never);

    await GET(makeReq());

    const enAttenteArgs = prismaMock.dossier.findMany.mock.calls[0]?.[0];
    expect(enAttenteArgs?.where).toMatchObject({ stage: { gte: 1, lte: 4 } });
    const stageChangedAt = (enAttenteArgs?.where as { stageChangedAt?: { lt?: Date } })
      ?.stageChangedAt;
    expect(stageChangedAt?.lt).toBeInstanceOf(Date);
    expect(enAttenteArgs?.orderBy).toEqual({ stageChangedAt: 'asc' });
  });

  it('builds activiteRecente from candidate sends and team actions, newest first', async () => {
    const created = new Date('2026-09-01T00:00:00Z');
    vi.mocked(prismaMock.dossier.groupBy).mockResolvedValueOnce([] as never);
    prismaMock.dossier.findMany.mockResolvedValueOnce([] as never); // enAttente
    prismaMock.dossier.findMany.mockResolvedValueOnce([
      {
        id: 'd1',
        reference: 'EB-202609-001',
        nom: 'HOUNGBO',
        prenom: 'Estelle',
        createdAt: created,
        authSubmittedAt: new Date('2026-09-02T00:00:00Z'),
        stageChangedAt: new Date('2026-09-03T00:00:00Z'), // differs from createdAt → counts as an event
      },
      {
        id: 'd2',
        reference: 'EB-202609-002',
        nom: 'ADJOVI',
        prenom: 'Roméo',
        createdAt: created,
        authSubmittedAt: null,
        stageChangedAt: created, // same instant as createdAt → NOT a separate event
      },
    ] as never);

    prismaMock.adminAction.findMany.mockResolvedValueOnce([
      {
        action: 'dossier.open',
        targetId: 'd1',
        createdAt: new Date('2026-09-04T00:00:00Z'),
        actor: { name: 'Compte exemple', email: 'x@test.local' },
      },
      {
        action: 'dossier.advance',
        targetId: 'deleted',
        createdAt: new Date('2026-09-05T00:00:00Z'),
        actor: { name: null, email: 'x@test.local' },
      },
    ] as never);
    prismaMock.dossier.findMany
      .mockResolvedValueOnce([] as never) // finance window
      .mockResolvedValueOnce([] as never) // open dossiers
      .mockResolvedValueOnce([] as never) // queue
      .mockResolvedValueOnce([{ id: 'd1', reference: 'EB-202609-001' }] as never); // references

    const res = await GET(makeReq());
    const body = (await res.json()) as {
      activiteRecente: {
        dossierId: string;
        reference: string;
        label: string;
        at: string;
        par?: string;
      }[];
    };

    // d1: opened + form + received, d2: received; the deleted dossier has no reference left.
    expect(body.activiteRecente).toHaveLength(4);
    expect(body.activiteRecente[0]).toMatchObject({
      dossierId: 'd1',
      reference: 'EB-202609-001',
      label: 'Dossier ouvert',
      par: 'Compte exemple',
    });
    expect(body.activiteRecente[1]).toMatchObject({
      dossierId: 'd1',
      label: "Formulaire d'authentification reçu",
    });
    expect(
      body.activiteRecente.some((e) => e.dossierId === 'd2' && e.label === 'Nouveau dossier reçu'),
    ).toBe(true);
  });

  it('gives the four figures and the dossiers waiting for the team, oldest first', async () => {
    vi.mocked(prismaMock.dossier.groupBy).mockResolvedValueOnce([
      { stage: 5, _count: { _all: 7 } },
    ] as never);
    const row = (id: string, days: number, correction = false) => ({
      id,
      reference: id,
      nom: 'E',
      prenom: 'X',
      stage: 1,
      stageChangedAt: new Date(Date.now() - days * 86_400_000),
      createdAt: new Date(),
      correctionRequestedAt: correction ? new Date() : null,
      ecole: { nom: 'FSS' },
      categorie: { libelle: 'Master', libelleCourt: null },
    });
    prismaMock.dossier.findMany
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce([row('old', 9), row('wait', 8, true), row('new', 1)] as never);

    const body = (await (await GET(makeReq())).json()) as {
      queue: unknown;
      aTraiter: { id: string; ecoleNom: string; categorieLabel: string }[];
    };
    expect(body.queue).toEqual({ aTraiter: 2, enRetard: 2, incomplets: 1, traites: 7 });
    expect(body.aTraiter.map((d) => d.id)).toEqual(['old', 'new']);
    expect(body.aTraiter[0]).toMatchObject({ ecoleNom: 'FSS', categorieLabel: 'Master' });
  });

  it('propagates 403 from requireAdmin without querying Prisma', async () => {
    mockRequireAdmin.mockResolvedValueOnce(
      NextResponse.json({ error: 'ADMIN_REQUIRED' }, { status: 403 }),
    );
    const res = await GET(makeReq());
    expect(res.status).toBe(403);
    expect(prismaMock.dossier.groupBy).not.toHaveBeenCalled();
  });
});
