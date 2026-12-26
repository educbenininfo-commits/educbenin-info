import type { Metadata } from 'next';
import Link from 'next/link';
import { EducBeninLogo } from '@/components/theme/EducBeninLogo';

export const metadata: Metadata = { title: 'Page introuvable' };

export default function NotFound() {
  return (
    <main className="prod maint-page">
      <div className="maint-card">
        <div>
          <Link href="/" aria-label="Accueil Educ Bénin">
            <EducBeninLogo height={30} />
          </Link>
        </div>
        <div className="maint-badge">Erreur 404</div>
        <h1>Cette page est introuvable.</h1>
        <p>L&rsquo;adresse est peut-être incomplète, ou la page a été déplacée.</p>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 10,
            marginTop: 22,
          }}
        >
          <Link href="/" className="btn btn-primary">
            Retour à l&rsquo;accueil
          </Link>
          <Link href="/suivre-mon-dossier" className="btn btn-outline">
            Suivre mon dossier
          </Link>
        </div>
      </div>
    </main>
  );
}
