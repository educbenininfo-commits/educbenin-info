import { describe, it, expect, vi } from 'vitest';
import { generateReference } from './reference';

const SEPT = new Date('2026-09-15T00:00:00Z');

/** In-memory stand-in: live dossiers + references recorded by past deletions. */
function fakeTx(live: string[], deleted: string[] = []) {
  return {
    $executeRawUnsafe: vi.fn().mockResolvedValue(0),
    dossier: {
      findMany: vi.fn(async (args: { where: { reference: { startsWith: string } } }) =>
        live
          .filter((r) => r.startsWith(args.where.reference.startsWith))
          .map((reference) => ({ reference })),
      ),
    },
    adminAction: {
      findMany: vi.fn(async () => deleted.map((reference) => ({ metadata: { reference } }))),
    },
  };
}
const next = (tx: ReturnType<typeof fakeTx>, now = SEPT) => generateReference(tx as never, now);

describe('generateReference', () => {
  it('formats as EB-MMYYYY-NNN with a 3-digit zero-padded sequence', async () => {
    expect(await next(fakeTx([]))).toBe('EB-092026-001');
  });

  it('continues after the highest reference of the month', async () => {
    expect(await next(fakeTx(['EB-092026-001', 'EB-092026-041']))).toBe('EB-092026-042');
  });

  it('ignores the other months', async () => {
    expect(await next(fakeTx(['EB-082026-007']))).toBe('EB-092026-001');
  });

  it('does not collide after a dossier in the middle was deleted', async () => {
    const tx = fakeTx(['EB-092026-001', 'EB-092026-003'], ['EB-092026-002']);
    expect(await next(tx)).toBe('EB-092026-004');
  });

  it("never gives a deleted dossier's reference to another candidate", async () => {
    const tx = fakeTx(['EB-092026-001'], ['EB-092026-002', 'EB-082026-050']);
    expect(await next(tx)).toBe('EB-092026-003');
  });

  it('compares numerically once the monthly sequence exceeds 999', async () => {
    expect(await next(fakeTx(['EB-092026-999', 'EB-092026-1000']))).toBe('EB-092026-1001');
  });

  it('takes the monthly lock before reading, so concurrent submissions queue up', async () => {
    const tx = fakeTx([]);
    await next(tx);
    expect(tx.$executeRawUnsafe).toHaveBeenCalledWith(
      'SELECT pg_advisory_xact_lock(hashtext($1))',
      'dossier-reference:EB-092026-',
    );
    expect(tx.$executeRawUnsafe.mock.invocationCallOrder[0]!).toBeLessThan(
      tx.dossier.findMany.mock.invocationCallOrder[0]!,
    );
  });
});
