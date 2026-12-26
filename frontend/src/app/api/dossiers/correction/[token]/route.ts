// Public correction endpoint for the Demande form (stage 1) — the
// counterpart of /api/dossiers/auth-form/[token] for stage 2. Reached via
// the link an admin sends from "Renvoyer pour correction"
// (POST /api/admin/dossiers/[id]/send-correction). Updates the SAME
// dossier row in place — never creates a new one — and clears
// `correctionRequestedAt` so the "Dossier MAJ" pill disappears once the
// candidate resubmits.
export const runtime = 'nodejs';

import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/server/prisma';
import { makeRequestContext, withRequestContext } from '@/lib/server/observability/request-context';
import {
  uploadPublicFile,
  CANDIDATE_DOCUMENT_MAX_BYTES,
} from '@/lib/server/upload/uploadPublicFile';
import { SPECIALTIES } from '@/lib/specialties';
import { isDesCategorie } from '@/lib/diploma-requirements';

export type CorrectionTokenReason = 'invalid' | 'expired' | 'already-submitted' | 'wrong-stage';

interface DossierPrefill {
  nom: string;
  prenom: string;
  whatsapp: string;
  nationalite: string | null;
  specialtyCodes: string[];
  // D.E.S. dossiers carry specialties; every other category one filière.
  isDes: boolean;
  categorieLabel: string | null;
  filiereId: string | null;
  filieres: { id: string; nom: string }[];
  // What the team asked to correct.
  motif: string | null;
  comments: { id: string; text: string }[];
}

async function validateCorrectionToken(
  token: string,
): Promise<
  | { valid: true; id: string; reference: string; prefill: DossierPrefill }
  | { valid: false; reason: CorrectionTokenReason }
> {
  const dossier = await prisma.dossier.findUnique({
    where: { correctionToken: token },
    select: {
      id: true,
      reference: true,
      stage: true,
      correctionTokenExpiresAt: true,
      correctionRequestedAt: true,
      motifRejet: true,
      comments: {
        where: { type: 'public' },
        orderBy: { createdAt: 'asc' },
        select: { id: true, text: true },
      },
      nom: true,
      prenom: true,
      whatsapp: true,
      nationalite: true,
      specialtyCodes: true,
      filiereId: true,
      categorieId: true,
      categorie: {
        select: {
          libelle: true,
          filieres: { orderBy: { createdAt: 'asc' }, select: { id: true, nom: true } },
        },
      },
    },
  });
  if (!dossier) return { valid: false, reason: 'invalid' };
  if (
    !dossier.correctionTokenExpiresAt ||
    dossier.correctionTokenExpiresAt.getTime() < Date.now()
  ) {
    return { valid: false, reason: 'expired' };
  }
  // Set when the link is created, cleared by the submission: one link, one use.
  if (!dossier.correctionRequestedAt) return { valid: false, reason: 'already-submitted' };
  if (dossier.stage !== 1) return { valid: false, reason: 'wrong-stage' };
  const isDes = isDesCategorie(dossier.categorieId);
  return {
    valid: true,
    id: dossier.id,
    reference: dossier.reference,
    prefill: {
      nom: dossier.nom,
      prenom: dossier.prenom,
      whatsapp: dossier.whatsapp,
      nationalite: dossier.nationalite,
      specialtyCodes: dossier.specialtyCodes,
      isDes,
      categorieLabel: dossier.categorie?.libelle ?? null,
      filiereId: dossier.filiereId,
      filieres: isDes ? [] : (dossier.categorie?.filieres ?? []),
      motif: dossier.motifRejet,
      comments: dossier.comments,
    },
  };
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ token: string }> },
): Promise<NextResponse> {
  const reqCtx = makeRequestContext(req.headers);
  return withRequestContext(reqCtx, async () => {
    const { token } = await ctx.params;
    const result = await validateCorrectionToken(token);
    const body = result.valid
      ? { valid: true as const, reference: result.reference, prefill: result.prefill }
      : result;
    return NextResponse.json(body);
  });
}

const REASON_STATUS: Record<CorrectionTokenReason, number> = {
  invalid: 404,
  expired: 410,
  'already-submitted': 409,
  'wrong-stage': 409,
};
const REASON_CODE: Record<CorrectionTokenReason, string> = {
  invalid: 'TOKEN_INVALID',
  expired: 'TOKEN_EXPIRED',
  'already-submitted': 'TOKEN_ALREADY_SUBMITTED',
  'wrong-stage': 'TOKEN_WRONG_STAGE',
};

const VALID_CODES = new Set(SPECIALTIES.map((s) => s.code));
const WHATSAPP_RE = /^\+[1-9]\d{6,14}$/;

const Fields = z.object({
  nom: z.string().trim().min(1),
  prenom: z.string().trim().min(1),
  whatsapp: z.string().trim().regex(WHATSAPP_RE),
  nationalite: z.string().trim().min(1).optional(),
  specialtyCodes: z.array(z.string()),
  filiereId: z.string().trim().min(1).optional(),
});

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ token: string }> },
): Promise<NextResponse> {
  const reqCtx = makeRequestContext(req.headers);
  return withRequestContext(reqCtx, async () => {
    const { token } = await ctx.params;
    const check = await validateCorrectionToken(token);
    if (!check.valid) {
      return NextResponse.json(
        { error: REASON_CODE[check.reason] },
        { status: REASON_STATUS[check.reason] },
      );
    }

    const form = await req.formData().catch(() => null);
    if (!form) {
      return NextResponse.json(
        { error: 'VALIDATION_FAILED', message: 'Invalid form data' },
        { status: 400 },
      );
    }

    const parsed = Fields.safeParse({
      nom: form.get('nom'),
      prenom: form.get('prenom'),
      whatsapp: form.get('whatsapp'),
      nationalite: form.get('nationalite') ?? undefined,
      specialtyCodes: form.getAll('specialtyCodes'),
      filiereId: form.get('filiereId') ?? undefined,
    });
    const { isDes, filieres } = check.prefill;
    const programmeOk =
      parsed.success &&
      (isDes
        ? parsed.data.specialtyCodes.length > 0 &&
          parsed.data.specialtyCodes.every((c) => VALID_CODES.has(c))
        : !parsed.data.filiereId || filieres.some((f) => f.id === parsed.data.filiereId));
    if (!parsed.success || !programmeOk) {
      return NextResponse.json(
        { error: 'VALIDATION_FAILED', message: 'Invalid request' },
        { status: 400 },
      );
    }

    const { id, reference } = check;
    const data: {
      nom: string;
      prenom: string;
      whatsapp: string;
      nationalite?: string;
      specialtyCodes?: string[];
      filiereId?: string;
      correctionRequestedAt: null;
      pieceJointeUrl?: string;
    } = {
      nom: parsed.data.nom,
      prenom: parsed.data.prenom,
      whatsapp: parsed.data.whatsapp,
      correctionRequestedAt: null,
    };
    if (isDes) data.specialtyCodes = parsed.data.specialtyCodes;
    else if (parsed.data.filiereId) data.filiereId = parsed.data.filiereId;
    if (parsed.data.nationalite) data.nationalite = parsed.data.nationalite;

    // Replacing the PDF is optional — if the candidate doesn't pick a new
    // one, the previously-submitted piece jointe stays as-is.
    const pdf = form.get('pdf');
    if (pdf instanceof File) {
      const upload = await uploadPublicFile(pdf, `dossiers/${reference}/piece-jointe`, {
        maxBytes: CANDIDATE_DOCUMENT_MAX_BYTES,
      });
      if (!upload.ok) {
        return NextResponse.json(
          { error: upload.error.code, message: 'File upload failed' },
          { status: upload.error.status },
        );
      }
      data.pieceJointeUrl = upload.path;
    }

    await prisma.dossier.update({ where: { id }, data });

    return NextResponse.json({ ok: true });
  });
}
