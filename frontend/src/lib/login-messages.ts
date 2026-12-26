// What the login screen says when signing in, or entering the back-office, is
// refused. Branches on ApiError.code/status, never shows them.
import { ApiError } from './api';

const BY_CODE: Record<string, string> = {
  INVALID_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
  EMAIL_NOT_VERIFIED:
    'Cette adresse e-mail n’est pas encore confirmée. Contactez un super administrateur.',
  ACCOUNT_SUSPENDED: 'Ce compte est suspendu. Contactez un super administrateur.',
  LOCKED_OUT:
    'Compte temporairement bloqué après plusieurs mots de passe erronés. Réessayez plus tard.',
  VALIDATION_FAILED: 'Vérifiez l’adresse e-mail et le mot de passe saisis.',
};

const TOO_MANY = 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
const UNAVAILABLE = 'Service momentanément indisponible. Réessayez dans quelques minutes.';
const OFFLINE = 'Le serveur ne répond pas. Vérifiez votre connexion internet et réessayez.';

export function loginErrorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return UNAVAILABLE;
  const known = BY_CODE[err.code];
  if (known) return known;
  if (err.status === 0) return OFFLINE;
  if (err.status === 429) return TOO_MANY;
  return UNAVAILABLE;
}

const REASONS = {
  acces: 'Ce compte n’a pas accès au back-office. Contactez un super administrateur.',
  indisponible: `Impossible de vérifier votre accès. ${UNAVAILABLE}`,
} as const;

export type LoginReason = keyof typeof REASONS;

/** Why the back-office sent the visitor to /connexion; null = simply not signed in. */
export function gateRefusal(err: unknown): LoginReason | null {
  if (err instanceof ApiError) {
    if (err.status === 401) return null;
    if (err.status === 403) return 'acces';
  }
  return 'indisponible';
}

export function loginReasonMessage(reason: string | null): string | null {
  return reason && Object.hasOwn(REASONS, reason) ? REASONS[reason as LoginReason] : null;
}
