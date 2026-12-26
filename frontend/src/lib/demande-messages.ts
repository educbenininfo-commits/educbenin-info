import { DossierApiError } from './dossiers-public-api';
import { TOO_LARGE_MESSAGE } from './upload-limits';

/** What to tell a candidate when a send fails: the cause, then what to do. */
export function sendErrorMessage(err: unknown): string {
  if (!(err instanceof DossierApiError) || err.code === 'TIMEOUT')
    return 'L’envoi n’a pas abouti. Vérifiez votre connexion, puis réessayez.';
  if (err.code === 'TOKEN_EXPIRED')
    return 'Ce lien a expiré. Écrivez-nous sur WhatsApp pour en recevoir un nouveau.';
  if (err.code === 'TOKEN_ALREADY_SUBMITTED')
    return 'Nous avons déjà reçu votre réponse avec ce lien. Vous n’avez rien d’autre à faire.';
  if (err.code.startsWith('TOKEN_'))
    return 'Ce lien n’est plus valable. Écrivez-nous sur WhatsApp pour en recevoir un nouveau.';
  if (err.status === 413) return TOO_LARGE_MESSAGE;
  if (err.status === 415) return 'Ce fichier n’est pas un PDF valide. Choisissez-en un autre.';
  if (err.status === 429)
    return 'Trop d’envois depuis cette connexion. Réessayez dans une heure, ou écrivez-nous sur WhatsApp.';
  if (err.status >= 500)
    return 'Le problème vient de notre côté. Réessayez dans quelques minutes, ou écrivez-nous sur WhatsApp.';
  return 'Une information n’a pas été acceptée. Relisez vos réponses, surtout votre numéro WhatsApp, puis réessayez.';
}
