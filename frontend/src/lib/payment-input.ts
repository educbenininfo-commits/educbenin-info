import { fmtF } from './dossiers-data';

export type PayeInput = { ok: true; value: number } | { ok: false; message: string };

/** Reads the "Payé" field; an amount outside 0…total due is refused, never adjusted. */
export function parsePaye(input: string, totalDue: number): PayeInput {
  const value = Number(input.trim() || '0');
  if (!Number.isInteger(value)) {
    return {
      ok: false,
      message: 'Montant non enregistré : saisissez un nombre entier, sans virgule.',
    };
  }
  if (value < 0) {
    return { ok: false, message: 'Montant non enregistré : il ne peut pas être négatif.' };
  }
  if (value > totalDue) {
    return {
      ok: false,
      message: `Montant non enregistré : il dépasse le total du dossier (${fmtF(totalDue)}).`,
    };
  }
  return { ok: true, value };
}
