export const runtime = 'nodejs';

import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/server/prisma';
import { redis } from '@/lib/server/redis';
import { createEmailLimiter } from '@/lib/server/middleware/rate-limit-by-email';
import { makeRequestContext, withRequestContext } from '@/lib/server/observability/request-context';
import { normalizeReference } from '@/lib/dossier-reference';
import { isNationalCandidate } from '@/lib/dossiers-data';
import type { AuthStatus } from '@/lib/tracking-steps';
import { signedUrl } from '@/lib/server/upload/supabase-storage-client';

const Query = z.object({
  reference: z.string().transform(normalizeReference).pipe(z.string().min(1)),
  whatsapp: z.string().trim().min(1),
});

function authStatusOf(d: {
  stage: number;
  nationalite: string | null;
  authSentAt: Date | null;
  authSubmittedAt: Date | null;
}): AuthStatus {
  // Same rule as nextStageFor: a national dossier goes from stage 1 to 3.
  if (isNationalCandidate(d.nationalite) && d.stage !== 2) return 'skipped';
  if (d.authSubmittedAt) return 'submitted';
  return d.authSentAt ? 'sent' : 'todo';
}

const limiter = createEmailLimiter(redis ? { redis } : {}, {
  bucket: 'dossiers:lookup',
  windowMs: 60 * 60 * 1000,
  max: Number(process.env.DOSSIERS_LOOKUP_RATE_LIMIT_MAX ?? 30),
  code: 'TOO_MANY_REQUESTS',
  message: 'Too many requests. Try again later.',
});

export async function GET(req: NextRequest): Promise<NextResponse> {
  const ctx = makeRequestContext(req.headers);
  return withRequestContext(ctx, async () => {
    const rateFail = await limiter.check(req, null);
    if (rateFail) return rateFail;

    const url = new URL(req.url);
    const parsed = Query.safeParse({
      reference: url.searchParams.get('reference'),
      whatsapp: url.searchParams.get('whatsapp'),
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'VALIDATION_FAILED', message: 'Invalid request' },
        { status: 400 },
      );
    }

    const dossier = await prisma.dossier.findFirst({
      where: { reference: parsed.data.reference, whatsapp: parsed.data.whatsapp },
      select: {
        reference: true,
        stage: true,
        motifRejet: true,
        ficheUploaded: true,
        recepisseUploaded: true,
        recepisseUrl: true,
        nationalite: true,
        authSentAt: true,
        authSubmittedAt: true,
        createdAt: true,
        stageChangedAt: true,
        correctionRequestedAt: true,
        ecole: { select: { nom: true } },
        categorie: { select: { libelle: true, libelleCourt: true } },
        comments: {
          where: { type: 'public' },
          orderBy: { createdAt: 'asc' },
          select: { id: true, text: true, createdAt: true },
        },
      },
    });
    if (!dossier) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Dossier introuvable.' },
        { status: 404 },
      );
    }

    const recepisseUrl =
      dossier.stage === 5 && dossier.recepisseUploaded
        ? await signedUrl(dossier.recepisseUrl)
        : null;

    return NextResponse.json({
      reference: dossier.reference,
      stage: dossier.stage,
      motifRejet: dossier.stage === 0 ? dossier.motifRejet : null,
      ficheUploaded: dossier.ficheUploaded,
      recepisseUrl,
      ecoleNom: dossier.ecole?.nom ?? null,
      authStatus: authStatusOf(dossier),
      receivedAt: dossier.createdAt,
      stageChangedAt: dossier.stageChangedAt,
      correctionRequestedAt: dossier.correctionRequestedAt ?? null,
      programme: dossier.categorie?.libelleCourt ?? dossier.categorie?.libelle ?? null,
      comments: dossier.comments.map((c) => ({
        id: c.id,
        text: c.text,
        createdAt: c.createdAt.toISOString(),
      })),
    });
  });
}
