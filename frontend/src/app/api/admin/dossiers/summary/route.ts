export const runtime = 'nodejs';

import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { requireDossierPermission } from '@/lib/server/middleware/require-dossier-permission';
import { enforceAdminRateLimit } from '@/lib/server/middleware/rate-limit-by-userid';
import { prisma } from '@/lib/server/prisma';
import { actionLabel } from '@/lib/dossier-actions';
import { isToProcess, queueCounts } from '@/lib/dossier-queue';
import { computeFinance, financeWindowStart } from '@/lib/server/dossiers/finance';

const ACTIVITY_WINDOW = 50;
const QUEUE_LIMIT = 100;
const ACTIVITY_LIMIT = 10;
const STALE_THRESHOLD_MS = 5 * 24 * 60 * 60 * 1000;

interface ActivityEvent {
  dossierId: string;
  reference: string;
  label: string;
  at: Date;
  /** Team member, for the actions of the team. */
  par?: string;
}

export async function GET(_req: NextRequest): Promise<NextResponse> {
  const auth = await requireDossierPermission('read');
  if (auth instanceof NextResponse) return auth;
  const denied = auth.deniedFor(1);
  if (denied) return denied;

  const limited = await enforceAdminRateLimit(auth.admin.id);
  if (limited) return limited;

  const now = new Date();
  const fiveDaysAgo = new Date(now.getTime() - STALE_THRESHOLD_MS);
  const financeSelect = {
    stage: true,
    montant: true,
    montantSupplement: true,
    paye: true,
    moyen: true,
    createdAt: true,
  } as const;

  const [grouped, enAttente, recentWindow, financeWindow, financeOpen, openDossiers, actions] =
    await Promise.all([
      prisma.dossier.groupBy({ by: ['stage'], _count: { _all: true } }),
      prisma.dossier.findMany({
        where: { stage: { gte: 1, lte: 4 }, stageChangedAt: { lt: fiveDaysAgo } },
        orderBy: { stageChangedAt: 'asc' },
        select: {
          id: true,
          reference: true,
          nom: true,
          prenom: true,
          stage: true,
          stageChangedAt: true,
        },
      }),
      prisma.dossier.findMany({
        orderBy: { updatedAt: 'desc' },
        take: ACTIVITY_WINDOW,
        select: {
          id: true,
          reference: true,
          createdAt: true,
          authSubmittedAt: true,
        },
      }),
      prisma.dossier.findMany({
        where: { createdAt: { gte: financeWindowStart(now) } },
        select: financeSelect,
      }),
      prisma.dossier.findMany({
        where: { stage: { gte: 1, lte: 4 } },
        select: financeSelect,
      }),
      prisma.dossier.findMany({
        where: { stage: { gte: 1, lte: 4 } },
        orderBy: { stageChangedAt: 'asc' },
        select: {
          id: true,
          reference: true,
          nom: true,
          prenom: true,
          stage: true,
          stageChangedAt: true,
          createdAt: true,
          correctionRequestedAt: true,
          ecole: { select: { nom: true } },
          categorie: { select: { libelle: true, libelleCourt: true } },
        },
      }),
      prisma.adminAction.findMany({
        where: { targetType: 'Dossier' },
        orderBy: { createdAt: 'desc' },
        take: ACTIVITY_WINDOW,
        select: {
          action: true,
          targetId: true,
          createdAt: true,
          actor: { select: { name: true, email: true } },
        },
      }),
    ]);

  const kpis: Record<string, number> = { '0': 0, '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
  for (const row of grouped) {
    if (row.stage >= 0 && row.stage <= 5) kpis[String(row.stage)] = row._count._all;
  }

  const events: ActivityEvent[] = [];
  for (const d of recentWindow) {
    events.push({
      dossierId: d.id,
      reference: d.reference,
      label: 'Nouveau dossier reçu',
      at: d.createdAt,
    });
    if (d.authSubmittedAt) {
      events.push({
        dossierId: d.id,
        reference: d.reference,
        label: "Formulaire d'authentification reçu",
        at: d.authSubmittedAt,
      });
    }
  }
  const targetIds = [...new Set(actions.flatMap((a) => (a.targetId ? [a.targetId] : [])))];
  const targets = targetIds.length
    ? await prisma.dossier.findMany({
        where: { id: { in: targetIds } },
        select: { id: true, reference: true },
      })
    : [];
  const references = new Map(targets.map((t) => [t.id, t.reference]));
  for (const a of actions) {
    const reference = a.targetId ? references.get(a.targetId) : undefined;
    if (!a.targetId || !reference) continue;
    events.push({
      dossierId: a.targetId,
      reference,
      label: actionLabel(a.action),
      at: a.createdAt,
      par: a.actor.name ?? a.actor.email.split('@')[0]!,
    });
  }
  events.sort((a, b) => b.at.getTime() - a.at.getTime());

  return NextResponse.json({
    kpis,
    queue: { ...queueCounts(openDossiers, now), traites: kpis['5'] ?? 0 },
    aTraiter: openDossiers
      .filter(isToProcess)
      .slice(0, QUEUE_LIMIT)
      .map(({ ecole, categorie, ...d }) => ({
        ...d,
        ecoleNom: ecole.nom,
        categorieLabel: categorie.libelleCourt ?? categorie.libelle,
      })),
    enAttente,
    activiteRecente: events.slice(0, ACTIVITY_LIMIT),
    finance: computeFinance(financeWindow, financeOpen, now),
  });
}
