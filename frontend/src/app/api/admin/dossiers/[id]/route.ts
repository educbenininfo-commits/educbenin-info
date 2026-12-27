export const runtime = 'nodejs';

import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireSuperadmin } from '@/lib/server/middleware';
import { requireDossierPermission } from '@/lib/server/middleware/require-dossier-permission';
import { enforceAdminRateLimit } from '@/lib/server/middleware/rate-limit-by-userid';
import { prisma } from '@/lib/server/prisma';
import { verifyCsrf } from '@/lib/server/auth';
import { logAdminAction } from '@/lib/server/admin/audit';
import { withSignedFileUrls } from '@/lib/server/dossiers/resolve-file-urls';
import { log } from '@/lib/server/observability/log';
import { deleteObject } from '@/lib/server/upload/supabase-storage-client';

// The sheet is fetched again after every action: one trace per visit is enough.
const OPEN_TRACE_MS = 30 * 60 * 1000;

/** Keeps who opened a dossier and when. Never blocks the reading of the dossier. */
async function traceOpening(actorId: string, dossierId: string): Promise<void> {
  try {
    const recent = await prisma.adminAction.findFirst({
      where: {
        actorId,
        action: 'dossier.open',
        targetType: 'Dossier',
        targetId: dossierId,
        createdAt: { gt: new Date(Date.now() - OPEN_TRACE_MS) },
      },
      select: { id: true },
    });
    if (recent) return;
    await logAdminAction(prisma, {
      actorId,
      action: 'dossier.open',
      targetType: 'Dossier',
      targetId: dossierId,
    });
  } catch (err) {
    log.warn('dossiers: opening trace failed', { err: String(err) });
  }
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireDossierPermission('read');
  if (auth instanceof NextResponse) return auth;

  const limited = await enforceAdminRateLimit(auth.admin.id);
  if (limited) return limited;

  const { id } = await ctx.params;
  const row = await prisma.dossier.findUnique({
    where: { id },
    include: {
      comments: { orderBy: { createdAt: 'asc' } },
      ecole: { select: { nom: true } },
      categorie: { select: { libelle: true, libelleCourt: true } },
      filiere: { select: { nom: true } },
    },
  });
  if (!row) {
    return NextResponse.json({ error: 'DOSSIER_NOT_FOUND' }, { status: 404 });
  }
  const { ecole, categorie, filiere, ...dossier } = row;
  const denied = auth.deniedFor(dossier.stage);
  if (denied) return denied;
  await traceOpening(auth.admin.id, id);

  return NextResponse.json({
    dossier: await withSignedFileUrls(dossier),
    // Kept apart from `dossier`: every mutation route returns that same shape
    // without these joins.
    programme: {
      ecoleNom: ecole?.nom ?? '',
      categorieLabel: categorie?.libelleCourt ?? categorie?.libelle ?? '',
      filiereLabel: filiere?.nom ?? null,
    },
  });
}

const PatchBody = z.object({
  montant: z.number().int().positive().optional(),
  montantSupplement: z.number().int().nonnegative().nullable().optional(),
  paye: z.number().int().optional(),
  moyen: z.enum(['Non renseigné', 'Mobile Money', 'Espèces', 'Virement']).optional(),
});

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfFail = verifyCsrf(req);
  if (csrfFail) return csrfFail;

  const auth = await requireDossierPermission('manage');
  if (auth instanceof NextResponse) return auth;

  const limited = await enforceAdminRateLimit(auth.admin.id);
  if (limited) return limited;

  const { id } = await ctx.params;
  const parsed = PatchBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_FAILED' }, { status: 400 });
  }

  const current = await prisma.dossier.findUnique({
    where: { id },
    select: { stage: true, montant: true, montantSupplement: true, paye: true },
  });
  if (!current) {
    return NextResponse.json({ error: 'DOSSIER_NOT_FOUND' }, { status: 404 });
  }
  const denied = auth.deniedFor(current.stage);
  if (denied) return denied;

  const { montant, montantSupplement, paye, moyen } = parsed.data;
  const data: Record<string, unknown> = {};
  if (montant !== undefined) data.montant = montant;
  if (montantSupplement !== undefined) data.montantSupplement = montantSupplement;
  if (moyen !== undefined) data.moyen = moyen;

  // The paid amount always stays between 0 and the total, whichever changes.
  if (paye !== undefined || montant !== undefined || montantSupplement !== undefined) {
    const supplement =
      montantSupplement !== undefined ? montantSupplement : current.montantSupplement;
    const ceiling = (montant ?? current.montant) + (supplement ?? 0);
    const nextPaye = paye ?? current.paye;
    if (nextPaye < 0 || nextPaye > ceiling) {
      return NextResponse.json({ error: 'PAYMENT_OUT_OF_RANGE', max: ceiling }, { status: 400 });
    }
  }
  if (paye !== undefined) data.paye = paye;

  // `include: comments` keeps the response's `dossier` shape identical to
  // Task 10's GET detail route — the modal (Task 22) sets its whole
  // `dossier` state directly from this response, and a response missing
  // `comments` would wipe the currently-displayed comment list.
  const dossier = await prisma.dossier.update({
    where: { id },
    data,
    include: { comments: { orderBy: { createdAt: 'asc' } } },
  });

  await logAdminAction(prisma, {
    actorId: auth.admin.id,
    action: 'dossier.payment_update',
    targetType: 'Dossier',
    targetId: id,
    metadata: data,
  });

  return NextResponse.json({ dossier: await withSignedFileUrls(dossier) });
}

const DeleteBody = z.object({ confirmReference: z.string().trim().min(1) });

// DELETE /api/admin/dossiers/[id] — SUPERADMIN only, irreversible. Requires
// the caller to echo back the dossier's exact reference (the UI's "type to
// confirm" modal enforces this too, but the server never trusts the client
// alone for something this destructive). Best-effort deletes every stored
// file before dropping the row — once the Dossier is gone those files are
// unreachable dead weight against the Supabase free-tier quota anyway.
export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfFail = verifyCsrf(req);
  if (csrfFail) return csrfFail;

  const auth = await requireSuperadmin();
  if (auth instanceof NextResponse) return auth;

  const limited = await enforceAdminRateLimit(auth.admin.id);
  if (limited) return limited;

  const { id } = await ctx.params;
  const parsed = DeleteBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_FAILED' }, { status: 400 });
  }

  const dossier = await prisma.dossier.findUnique({ where: { id } });
  if (!dossier) {
    return NextResponse.json({ error: 'DOSSIER_NOT_FOUND' }, { status: 404 });
  }
  if (parsed.data.confirmReference !== dossier.reference) {
    return NextResponse.json(
      { error: 'REFERENCE_MISMATCH', message: 'La référence saisie ne correspond pas au dossier.' },
      { status: 400 },
    );
  }

  await Promise.all(
    [
      dossier.pieceJointeUrl,
      dossier.diplomaBacUrl,
      dossier.diplomaDoctoratUrl,
      dossier.diplomaBacTranslatedUrl,
      dossier.diplomaDoctoratTranslatedUrl,
      dossier.ficheUrl,
      dossier.recepisseUrl,
    ].map((path) => deleteObject(path)),
  );

  await prisma.$transaction(async (tx) => {
    await tx.dossierComment.deleteMany({ where: { dossierId: id } });
    await tx.dossier.delete({ where: { id } });
    await logAdminAction(tx, {
      actorId: auth.admin.id,
      action: 'dossier.delete',
      targetType: 'Dossier',
      targetId: id,
      metadata: {
        reference: dossier.reference,
        nom: dossier.nom,
        prenom: dossier.prenom,
        whatsapp: dossier.whatsapp,
        stage: dossier.stage,
        specialtyCodes: dossier.specialtyCodes,
      },
    });
  });

  return NextResponse.json({ ok: true });
}
