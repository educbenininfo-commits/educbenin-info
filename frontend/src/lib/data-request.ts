// "Mes données" page: turns the visitor's choices into an ordinary contact
// message, so requests land in the team's existing Messages screen.
import type { CreateContactMessageInput } from './contact-public-api';

export type DataRequestKind = 'acces' | 'correction' | 'opposition' | 'suppression';

export const DATA_REQUEST_KINDS: { id: DataRequestKind; label: string; hint: string }[] = [
  { id: 'acces', label: 'Voir mes données', hint: 'Recevoir une copie de ce que nous avons.' },
  { id: 'correction', label: 'Corriger mes données', hint: 'Changer une information fausse.' },
  { id: 'suppression', label: 'Supprimer mes données', hint: 'Effacer mon dossier et mes pièces.' },
  { id: 'opposition', label: 'M’opposer à une utilisation', hint: 'Refuser un usage précis.' },
];

const ASK: Record<DataRequestKind, [subject: string, sentence: string]> = {
  acces: ['accès', 'recevoir une copie de mes données'],
  correction: ['correction', 'corriger mes données'],
  suppression: ['suppression', 'supprimer mes données'],
  opposition: ['opposition', 'm’opposer à une utilisation de mes données'],
};

export interface DataRequestInput {
  kind: DataRequestKind | null;
  nom: string;
  reference: string;
  email: string;
  telephone: string;
  details: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The phone field gives "+229" alone when nothing was typed. */
function hasPhone(telephone: string): boolean {
  return telephone.replace(/\D/g, '').length > 4;
}

export function dataRequestErrors(
  input: DataRequestInput,
): Partial<Record<'kind' | 'nom' | 'contact' | 'details', string>> {
  const email = input.email.trim();
  return {
    ...(input.kind ? {} : { kind: 'Choisissez ce que vous demandez.' }),
    ...(input.nom.trim() ? {} : { nom: 'Écrivez votre nom complet.' }),
    ...(email && !EMAIL_RE.test(email)
      ? { contact: 'Adresse e-mail incomplète. Vérifiez-la, ou laissez-la vide.' }
      : !email && !hasPhone(input.telephone)
        ? { contact: 'Donnez un e-mail ou un numéro WhatsApp pour recevoir la réponse.' }
        : {}),
    ...((input.kind === 'correction' || input.kind === 'opposition') && !input.details.trim()
      ? { details: 'Expliquez en une phrase ce que vous voulez changer ou refuser.' }
      : {}),
  };
}

/** Call only when `dataRequestErrors` is empty. */
export function buildDataRequest(input: DataRequestInput): CreateContactMessageInput {
  const [subject, sentence] = ASK[input.kind ?? 'acces'];
  const reference = input.reference.trim().toUpperCase();
  const email = input.email.trim();
  const details = input.details.trim();
  return {
    nom: input.nom.trim(),
    ...(email ? { email } : {}),
    ...(hasPhone(input.telephone) ? { telephone: input.telephone } : {}),
    sujet: `Données personnelles : ${subject}${reference ? ` (${reference})` : ''}`,
    message: [
      `Demande : ${sentence}.`,
      reference && `Référence du dossier : ${reference}`,
      details && `Précisions : ${details}`,
    ]
      .filter(Boolean)
      .join('\n'),
  };
}
