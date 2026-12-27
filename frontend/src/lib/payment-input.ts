import { fmtF } from './dossiers-data';
import { fmtF2 } from './format';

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

/** Reads the total the team sets on a dossier; spaces are allowed ("65 000"). */
export function parseMontant(input: string, alreadyPaid: number): PayeInput {
  const value = Number(input.replace(/\s/g, '') || '0');
  if (!Number.isInteger(value) || value <= 0) {
    return { ok: false, message: 'Écrivez un montant en chiffres, par exemple 65 000.' };
  }
  if (value < alreadyPaid) {
    return {
      ok: false,
      message: `Ce montant est plus petit que ce qui est déjà payé (${fmtF2(alreadyPaid)}).`,
    };
  }
  return { ok: true, value };
}

/** WhatsApp text giving the candidate the amount of their own dossier. */
export function amountMessage(d: { prenom: string; reference: string; total: number }): string {
  return [
    `Bonjour ${d.prenom},`,
    `Nous avons bien reçu et étudié votre dossier ${d.reference}.`,
    `Le montant de votre accompagnement est de ${fmtF2(d.total)}.`,
    'Répondez à ce message pour convenir du paiement et de la suite de la procédure.',
    'L’équipe Educ Bénin',
  ].join('\n\n');
}
