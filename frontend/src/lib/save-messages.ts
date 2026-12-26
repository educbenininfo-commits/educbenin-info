import { ApiError } from './api';

/** Message for a back-office save the server refused. */
export function saveErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 403)
      return 'Non enregistré : votre compte est en lecture seule sur cet écran.';
    if (err.status === 400) return 'Non enregistré : une des valeurs saisies n’est pas valide.';
  }
  return 'Non enregistré : le serveur n’a pas répondu. Réessayez dans un instant.';
}
