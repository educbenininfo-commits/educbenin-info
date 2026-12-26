// Wording of the candidate's tracking timeline. Each step reads differently
// before, during and after it happens, so nothing is announced too early.
import { trackingStageState, type TrackingStageState } from './tracking-stage';

/** "skipped": the candidate does not go through the authentication step. */
export type AuthStatus = 'skipped' | 'todo' | 'sent' | 'submitted';

export interface TrackingInput {
  stage: number;
  authStatus: AuthStatus;
  ecoleNom: string | null;
}

export interface TrackingStep {
  n: number;
  title: string;
  desc: string;
  state: TrackingStageState;
}

const AUTH_NOW: Record<AuthStatus, string> = {
  skipped: '',
  todo: 'Vous recevrez par WhatsApp un lien pour remplir le formulaire d’authentification.',
  sent: 'Un lien vous a été envoyé par WhatsApp pour remplir le formulaire d’authentification.',
  submitted:
    'Votre formulaire d’authentification est bien reçu. Notre équipe poursuit la démarche.',
};

export function trackingSteps({ stage, authStatus, ecoleNom }: TrackingInput): TrackingStep[] {
  const place = `auprès de votre établissement${ecoleNom ? ` (${ecoleNom})` : ''}`;
  const steps: { n: number; title: string; desc: Record<TrackingStageState, string> }[] = [
    {
      n: 1,
      title: 'Dossier en cours de traitement',
      desc: {
        next: 'Vos pièces seront vérifiées par notre équipe.',
        now: 'Vos pièces sont en cours de vérification par notre équipe.',
        done: 'Vos pièces ont été vérifiées par notre équipe.',
      },
    },
    {
      n: 2,
      title: 'Authentification du diplôme',
      desc: {
        next: AUTH_NOW.todo,
        now: AUTH_NOW[authStatus],
        done:
          authStatus === 'todo'
            ? 'Aucune démarche ne vous a été demandée pour cette étape.'
            : 'L’étape d’authentification est terminée.',
      },
    },
    {
      n: 3,
      title: 'Inscription en ligne',
      desc: {
        next: 'Vous vous inscrirez sur le portail officiel, puis vous nous transmettrez votre fiche d’inscription ici.',
        now: 'Cette étape vous revient : suivez les deux actions ci-dessous.',
        done: 'Votre inscription en ligne est terminée.',
      },
    },
    {
      n: 4,
      title: 'Dépôt de dossier',
      desc: {
        next: `Votre dossier complet sera déposé ${place}.`,
        now: `Votre dossier complet est en cours de dépôt ${place}.`,
        done: `Votre dossier complet a été déposé ${place}.`,
      },
    },
    {
      n: 5,
      title: 'Dossier déposé avec succès',
      desc: {
        next: 'Votre preuve de dépôt sera téléchargeable ici.',
        now: 'Votre preuve de dépôt sera téléchargeable ici.',
        done: 'Votre dossier est déposé.',
      },
    },
  ];
  return steps
    .filter((s) => s.n !== 2 || authStatus !== 'skipped')
    .map(({ n, title, desc }) => {
      const state = trackingStageState(n, stage);
      return { n, title, desc: desc[state], state };
    });
}
