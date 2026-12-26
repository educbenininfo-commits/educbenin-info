// The ONE place for the publisher's official details. Every page, footer,
// form, e-mail and PDF reads them from here; legal-info.test.ts refuses a
// copy elsewhere.
//
// `null` means "[À COMPLÉTER]": the owner has not given the information yet.
// Pages must skip a null value, never print a placeholder. Never add a birth
// date or an identity number here.
//
// The everyday service contact (WhatsApp, e-mail of the Contact page) is a
// different thing: it is edited in the back-office, see contact-display.ts.
import { whatsappLink } from './contact-display';

export interface LegalProvider {
  name: string;
  role: string;
  /** Only what is verified; what is unknown stays out of the page. */
  place: string;
}

export const LEGAL_INFO = {
  publisher: {
    name: 'MERRUDIT',
    legalForm: 'entreprise individuelle',
    owner: 'LISSANON Vedonan Horace Peren',
    publicationDirector: 'Horace LISSANON',
    rccm: 'RB/ABC/23 A 92359',
    rccmRegistry: 'Tribunal de commerce de Cotonou',
    ifu: '0202346090048',
    address:
      'Maison Padonou Bernard LISSANON, parcelle C/SB, Womey Centre (Marché Womey), Godomey, Abomey-Calavi, Atlantique, Bénin',
    phone: '+229 67 91 36 45',
    email: 'lissanonpren@gmail.com',
    dataEmail: 'lissanonpren@gmail.com',
  },
  site: { name: 'Educ Bénin', url: 'https://www.educbenin.info', label: 'www.educbenin.info' },
  // Address published by Vercel in its own terms (checked 2026-12-26).
  host: {
    name: 'Vercel Inc.',
    address: '440 N Barranca Ave #4133, Covina, CA 91723, États-Unis',
    url: 'https://vercel.com',
    label: 'vercel.com',
  },
  // Services the code really calls. Upstash, Resend: the region holding the
  // data is not verified, only the company's country is given.
  providers: [
    {
      name: 'Vercel',
      role: 'héberge le site',
      place: 'Allemagne (serveurs à Francfort), société américaine',
    },
    {
      name: 'Supabase',
      role: 'garde les dossiers et les pièces déposées',
      place: 'Allemagne (serveurs à Francfort)',
    },
    {
      name: 'Upstash',
      role: 'bloque les envois abusifs (adresse IP, compteur d’essais)',
      place: 'États-Unis (société américaine)',
    },
    {
      name: 'Resend',
      role: 'envoie les e-mails de service à notre équipe',
      place: 'États-Unis (société américaine)',
    },
    {
      name: 'Google',
      role: 'permet à notre équipe de se connecter ; candidats non concernés',
      place: 'États-Unis (société américaine)',
    },
    {
      name: 'WhatsApp (Meta)',
      role: 'transporte les messages que nous échangeons avec vous',
      place: 'États-Unis (société américaine)',
    },
    {
      name: 'Google, Apple, Mozilla ou Microsoft (selon l’appareil)',
      role: 'transmettent les alertes chiffrées reçues par notre équipe',
      place: 'États-Unis (sociétés américaines)',
    },
  ] satisfies LegalProvider[],
  updatedAt: '26 décembre 2026',

  // [À COMPLÉTER] — shown only once filled in.
  /** Say "en cours" only when the owner confirms the APDP filing has started. */
  apdpDeclaration: null as string | null,
  /** How long a file is kept once closed, e.g. "12 mois après …". */
  fileRetention: null as string | null,
  /** Cancellation and refund conditions, one paragraph per entry. */
  refundTerms: null as string[] | null,
};

export function publisherLine(): string {
  return `${LEGAL_INFO.site.name}, édité par ${LEGAL_INFO.publisher.name}`;
}

export function publisherWhatsappLink(): string {
  return whatsappLink(LEGAL_INFO.publisher.phone);
}
