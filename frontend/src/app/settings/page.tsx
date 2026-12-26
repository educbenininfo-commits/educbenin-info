// /settings — account-level controls.
//
// Two flows live here today:
//   1. Set / change password
//      - If the account was created via OAuth (hasPassword=false), the
//        "Set password" form calls POST /api/auth/set-password — no current
//        password required, because there isn't one.
//      - Otherwise the "Change password" form calls PUT /api/auth/change-password
//        with currentPassword + newPassword.
//   2. Link a provider (Google)
//      - When Google is not already linked, the button kicks the user to
//        GET /api/auth/oauth/google/start?next=/settings, which goes through
//        the normal OAuth dance and lands back on /settings linked.
//      - When already linked, we just show a "linked" pill — no unlink action
//        yet (would need a /api/auth/oauth/google/unlink endpoint with a
//        guard refusing to leave the user without any sign-in method).
'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

export default function SettingsPage() {
  const user = useUser();
  const { refresh } = useAuth();
  const { toast } = useToast();

  // Password form state — fields used by either branch.
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return (
      <main className="prod simple-page">
        <p className="hint">Chargement…</p>
      </main>
    );
  }

  const hasPassword = user.hasPassword;
  const googleLinked = user.linkedProviders.includes('google');

  async function onSubmitPassword(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword.length === 0) {
      setError('Saisissez un nouveau mot de passe.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }

    setSubmitting(true);
    try {
      if (hasPassword) {
        await api('/api/auth/change-password', {
          method: 'PUT',
          body: { currentPassword, newPassword },
        });
        toast('Mot de passe mis à jour.', 'success');
      } else {
        await api('/api/auth/set-password', {
          method: 'POST',
          body: { newPassword },
        });
        toast('Mot de passe défini. Vous pouvez maintenant vous connecter par e-mail.', 'success');
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        const map: Record<string, string> = {
          INVALID_CREDENTIALS: 'Mot de passe actuel incorrect.',
          PASSWORD_BANNED: 'Ce mot de passe est trop courant.',
          PASSWORD_TOO_SHORT: err.message || 'Mot de passe trop court.',
          PASSWORD_PWNED: 'Ce mot de passe a fuité — choisissez-en un autre.',
          PASSWORD_ALREADY_SET:
            'Un mot de passe est déjà défini. Utilisez « changer le mot de passe ».',
          VALIDATION_FAILED: 'Champs invalides.',
        };
        setError(map[err.code] ?? err.message);
      } else {
        setError('Erreur réseau. Réessayez.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="prod simple-page">
      <header>
        <h1>Paramètres</h1>
        <p className="hint">Connecté en tant que {user.email}</p>
      </header>

      {/* ── Password section ─────────────────────────────────────────── */}
      <section className="panel">
        <h2>{hasPassword ? 'Changer le mot de passe' : 'Définir un mot de passe'}</h2>
        <p className="hint">
          {hasPassword
            ? 'Vous pouvez modifier votre mot de passe ici. Les autres sessions seront déconnectées.'
            : 'Votre compte utilise Google. Ajoutez un mot de passe pour vous connecter aussi par e-mail.'}
        </p>
        <form onSubmit={onSubmitPassword}>
          {hasPassword && (
            <label className="field">
              Mot de passe actuel
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </label>
          )}
          <label className="field">
            Nouveau mot de passe
            <input
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
          <label className="field">
            Confirmer le nouveau mot de passe
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="err-msg">
              {error}
            </p>
          )}
          <button type="submit" disabled={submitting} className="btn btn-primary">
            {submitting
              ? 'Enregistrement…'
              : hasPassword
                ? 'Changer le mot de passe'
                : 'Définir le mot de passe'}
          </button>
        </form>
      </section>

      {/* ── Linked providers section ────────────────────────────────── */}
      <section className="panel">
        <h2>Comptes liés</h2>
        <div className="linked-row">
          <div className="grow">
            <span>Google</span>
            <span className="hint">
              {googleLinked
                ? 'Vous pouvez vous connecter avec Google.'
                : 'Liez votre compte Google pour vous connecter en un geste.'}
            </span>
          </div>
          {googleLinked ? (
            <span className="pill ok">Lié</span>
          ) : (
            <a href="/api/auth/oauth/google/start?next=/settings" className="btn btn-outline">
              Lier Google
            </a>
          )}
        </div>
      </section>

      <Link href="/admin/tableau-de-bord" className="btn btn-outline">
        Retour au tableau de bord
      </Link>
    </main>
  );
}
