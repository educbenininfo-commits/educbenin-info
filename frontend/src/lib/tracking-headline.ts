import type { LookupResult } from './dossiers-public-api';

type Input = Pick<
  LookupResult,
  'stage' | 'authStatus' | 'ficheUploaded' | 'correctionRequestedAt' | 'recepisseUrl'
>;

const WAIT = 'Vous n’avez rien à faire pour le moment.';

/** First thing the candidate reads: is it my turn, or the team's? */
export function trackingHeadline(d: Input): {
  title: string;
  text: string;
  turn: 'candidat' | 'equipe' | 'fini';
} {
  if (d.stage === 5)
    return {
      title: 'Votre dossier est déposé',
      text: d.recepisseUrl
        ? 'Votre preuve de dépôt est prête à télécharger ci-dessous.'
        : 'Votre preuve de dépôt sera bientôt disponible ici.',
      turn: 'fini',
    };
  if (d.stage === 0)
    return {
      title: 'Votre dossier est à corriger',
      text: 'Lisez le motif ci-dessous, puis écrivez-nous.',
      turn: 'candidat',
    };
  if (d.correctionRequestedAt)
    return {
      title: 'Une information est à corriger',
      text: 'Votre dossier reprendra dès que nous aurons votre correction.',
      turn: 'candidat',
    };
  if (d.stage === 2)
    return d.authStatus === 'sent'
      ? {
          title: 'Un formulaire vous attend',
          text: 'Remplissez-le avec le lien reçu sur WhatsApp.',
          turn: 'candidat',
        }
      : { title: 'Authentification de votre diplôme', text: WAIT, turn: 'equipe' };
  if (d.stage === 3)
    return d.ficheUploaded
      ? { title: 'Votre fiche est bien reçue', text: WAIT, turn: 'equipe' }
      : {
          title: 'À vous de vous inscrire en ligne',
          text: 'Faites les deux actions ci-dessous.',
          turn: 'candidat',
        };
  if (d.stage === 4)
    return { title: 'Votre dossier est en cours de dépôt', text: WAIT, turn: 'equipe' };
  return { title: 'Nous vérifions vos pièces', text: WAIT, turn: 'equipe' };
}
