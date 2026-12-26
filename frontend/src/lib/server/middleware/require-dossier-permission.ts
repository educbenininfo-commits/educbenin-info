// Dossier routes answer to two modules of the Comptes admin & rôles grid:
// "Dossiers rejetés" for a dossier at stage 0, "Dossiers" for every other
// stage. The stage is only known once the row is loaded, so the check has two
// steps: this gate refuses an actor who has the level on neither module, then
// the handler calls `deniedFor(dossier.stage)` before returning or changing
// anything.
import 'server-only';
import { NextResponse } from 'next/server';
import { prisma } from '../prisma';
import { requireAdmin } from './index';
import type { AdminContext } from './index';
import { permRank, type ModulePermissions, type PermLevel } from './require-module-permission';

export type DossierModule = 'dossiers' | 'dossiersRejetes';

export interface DossierContext extends AdminContext {
  /** 403 when the actor's level doesn't cover a dossier at this stage, else null. */
  deniedFor(stage: number): NextResponse | null;
}

export function hasDossierLevel(
  role: string,
  modulePermissions: unknown,
  moduleKey: DossierModule,
  minLevel: Exclude<PermLevel, 'none'>,
): boolean {
  if (role === 'SUPERADMIN') return true;
  const level = (modulePermissions as Partial<ModulePermissions> | null)?.[moduleKey] ?? 'none';
  return permRank(level) >= permRank(minLevel);
}

function refused(): NextResponse {
  return NextResponse.json(
    { error: 'MODULE_PERMISSION_REQUIRED', message: 'Insufficient module permission' },
    { status: 403 },
  );
}

export async function requireDossierPermission(
  minLevel: Exclude<PermLevel, 'none'>,
): Promise<DossierContext | NextResponse> {
  const auth = await requireAdmin('ADMIN');
  if (auth instanceof NextResponse) return auth;
  if (auth.admin.role === 'SUPERADMIN') return { ...auth, deniedFor: () => null };

  const row = await prisma.user.findUnique({
    where: { id: auth.admin.id },
    select: { modulePermissions: true },
  });
  const can = (moduleKey: DossierModule) =>
    hasDossierLevel(auth.admin.role, row?.modulePermissions, moduleKey, minLevel);

  if (!can('dossiers') && !can('dossiersRejetes')) return refused();
  return {
    ...auth,
    deniedFor: (stage) => (can(stage === 0 ? 'dossiersRejetes' : 'dossiers') ? null : refused()),
  };
}
