import { isNationalCandidate, type DossierDetail } from './dossiers-data';

const ACTION_LABELS: Record<string, string> = {
  'dossier.open': 'Dossier ouvert',
  'dossier.advance': 'Passage à l’étape suivante',
  'dossier.retreat': 'Retour à l’étape précédente',
  'dossier.auth_send': 'Formulaire d’authentification envoyé',
  'dossier.auth_resend': 'Formulaire d’authentification renvoyé',
  'dossier.comment_add': 'Commentaire ajouté',
  'dossier.correction_send': 'Lien de correction envoyé',
  'dossier.delete': 'Dossier supprimé',
  'dossier.edit': 'Informations du dossier modifiées',
  'dossier.payment_update': 'Paiement mis à jour',
  'dossier.recepisse_upload': 'Preuve de dépôt ajoutée',
  'dossier.reject': 'Dossier rejeté',
  'dossier.restore': 'Dossier restauré',
  'dossier.zip_export': 'Dossier exporté (ZIP)',
};

/** French wording of an audit-log action for the dossier history. */
export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? 'Autre action';
}

export type AuthSendButtonState = {
  enabled: boolean;
  hidden: boolean;
  label: string;
  title: string;
};

// The auth-send button always stays clickable at stage 2, whether this is
// the first send or a resend, so the team can resend a lost link.
// 10-backoffice-dossiers.md: "Authentification du diplôme" only applies to
// foreign candidates — a national (Béninois) dossier never passes through
// stage 2 at all (see nextStageFor/prevStageFor), so the button is hidden.
export function authSendButtonState(
  d: Pick<DossierDetail, 'stage' | 'nationalite' | 'authSentAt' | 'authSubmittedAt'>,
): AuthSendButtonState {
  if (isNationalCandidate(d.nationalite)) {
    return { enabled: false, hidden: true, label: '', title: '' };
  }
  if (d.stage > 2) {
    return d.authSentAt || d.authSubmittedAt
      ? {
          enabled: false,
          hidden: false,
          label: 'Authentification déjà traitée',
          title: 'Cette étape est déjà terminée pour ce dossier.',
        }
      : {
          enabled: false,
          hidden: false,
          label: 'Authentification non demandée',
          title: 'Le formulaire n’a jamais été envoyé au candidat pour ce dossier.',
        };
  }
  if (d.stage !== 2) {
    return {
      enabled: false,
      hidden: false,
      label: "Formulaire d'authentification",
      title: 'Disponible une fois le dossier à l’étape « Authentification du diplôme en cours ».',
    };
  }
  return {
    enabled: true,
    hidden: false,
    label: d.authSentAt
      ? "Renvoyer le formulaire d'authentification"
      : "Envoyer le formulaire d'authentification",
    title: d.authSentAt
      ? 'Envoie un nouveau lien par WhatsApp (le précédent lien cesse de fonctionner).'
      : 'Envoie le lien du formulaire par WhatsApp au candidat.',
  };
}
