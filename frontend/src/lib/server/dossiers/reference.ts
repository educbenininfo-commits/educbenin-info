import 'server-only';
import type { Prisma } from '@prisma/client';

type ReferenceTx = Pick<Prisma.TransactionClient, '$executeRawUnsafe' | 'dossier' | 'adminAction'>;

/**
 * Generates the next `EB-MMYYYY-NNN` reference for the given month. Must be
 * called INSIDE the same transaction that inserts the new Dossier row.
 *
 * - The number follows the highest one ever issued this month, never the row
 *   count: after a deletion the count points at a reference still in use,
 *   which made every later submission of the month fail.
 * - Deleted dossiers still count (their reference survives in the
 *   `dossier.delete` audit row), so a reference is never given to someone else.
 * - The advisory lock, held until the transaction ends, makes simultaneous
 *   submissions queue up instead of computing the same number.
 */
export async function generateReference(tx: ReferenceTx, now: Date = new Date()): Promise<string> {
  const mmyyyy = `${String(now.getUTCMonth() + 1).padStart(2, '0')}${now.getUTCFullYear()}`;
  const prefix = `EB-${mmyyyy}-`;

  await tx.$executeRawUnsafe(
    'SELECT pg_advisory_xact_lock(hashtext($1))',
    `dossier-reference:${prefix}`,
  );

  const live = await tx.dossier.findMany({
    where: { reference: { startsWith: prefix } },
    select: { reference: true },
  });
  const deletions = await tx.adminAction.findMany({
    where: {
      action: 'dossier.delete',
      metadata: { path: ['reference'], string_starts_with: prefix },
    },
    select: { metadata: true },
  });

  const issued = [
    ...live.map((d) => d.reference),
    ...deletions.map((a) => (a.metadata as { reference?: unknown } | null)?.reference),
  ];
  let highest = 0;
  for (const reference of issued) {
    if (typeof reference !== 'string' || !reference.startsWith(prefix)) continue;
    const n = Number(reference.slice(prefix.length));
    if (Number.isInteger(n) && n > highest) highest = n;
  }
  return `${prefix}${String(highest + 1).padStart(3, '0')}`;
}
