export const runtime = 'nodejs';

import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { verifyCsrf } from '@/lib/server/auth';
import { requireDossierPermission } from '@/lib/server/middleware/require-dossier-permission';
import { enforceAdminRateLimit } from '@/lib/server/middleware/rate-limit-by-userid';
import { prisma } from '@/lib/server/prisma';
import { logAdminAction } from '@/lib/server/admin/audit';
import { withSignedFileUrls } from '@/lib/server/dossiers/resolve-file-urls';
import { nextStageFor } from '@/lib/dossiers-data';

export async function POST(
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
  const dossier = await prisma.dossier.findUnique({
    where: { id },
    select: { id: true, reference: true, stage: true, nationalite: true, recepisseUploaded: true },
  });
  if (!dossier) {
    return NextResponse.json({ error: 'DOSSIER_NOT_FOUND' }, { status: 404 });
  }
  const denied = auth.deniedFor(dossier.stage);
  if (denied) return denied;
  if (dossier.stage < 1 || dossier.stage > 4) {
    return NextResponse.json({ error: 'WRONG_STAGE' }, { status: 409 });
  }

  // Stage 5 tells the candidate their dossier was deposited and offers the
  // proof for download — never without that proof.
  if (dossier.stage === 4 && !dossier.recepisseUploaded) {
    return NextResponse.json({ error: 'PROOF_REQUIRED' }, { status: 409 });
  }

  // National (Béninois) candidates skip stage 2 (Authentification du
  // diplôme) — see lib/dossiers-data.ts's nextStageFor doc comment.
  const nextStage = nextStageFor(dossier.stage, dossier.nationalite);
  // `include: comments` — see Task 11's identical note.
  const updated = await prisma.dossier.update({
    where: { id },
    data: { stage: nextStage, stageChangedAt: new Date() },
    include: { comments: { orderBy: { createdAt: 'asc' } } },
  });

  await logAdminAction(prisma, {
    actorId: auth.admin.id,
    action: 'dossier.advance',
    targetType: 'Dossier',
    targetId: id,
    metadata: { reference: dossier.reference, previousStage: dossier.stage, newStage: nextStage },
  });

  return NextResponse.json({ dossier: await withSignedFileUrls(updated) });
}
