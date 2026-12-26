'use client';

import Link from 'next/link';
import { EducBeninLogo } from '@/components/theme/EducBeninLogo';

export default function ErrorBoundary({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main className="prod maint-page">
      <div className="maint-card">
        <div>
          <EducBeninLogo height={30} />
        </div>
        <div className="maint-badge">Erreur</div>
        <h1>Une erreur est survenue.</h1>
        <p>
          Cette page n&rsquo;a pas pu s&rsquo;afficher. Réessayez ; si le problème persiste, revenez
          un peu plus tard.
        </p>
        {error.digest && <p className="maint-sub">Code à communiquer : {error.digest}</p>}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 10,
            marginTop: 22,
          }}
        >
          <button type="button" className="btn btn-primary" onClick={() => retry()}>
            Réessayer
          </button>
          <Link href="/" className="btn btn-outline">
            Retour à l&rsquo;accueil
          </Link>
        </div>
      </div>
    </main>
  );
}
