export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import Link from 'next/link';
import { DataRequestForm } from '@/components/public/DataRequestForm';
import { PublicBottomNav } from '@/components/public/PublicBottomNav';
import { PublicFooter } from '@/components/public/PublicFooter';
import { PublicNav } from '@/components/public/PublicNav';
import { LEGAL_INFO } from '@/lib/legal-info';

export const metadata: Metadata = {
  title: 'Mes données',
  description: 'Demandez à voir, corriger ou supprimer les données que vous avez confiées.',
  alternates: { canonical: '/mes-donnees' },
};

export default function MesDonneesPage() {
  const { dataEmail, name } = LEGAL_INFO.publisher;
  return (
    <div className="prod">
      <PublicNav active="mes-donnees" />
      <PublicBottomNav active="mes-donnees" />
      <div className="legal">
        <div className="k">Vos données</div>
        <h1>Voir, corriger ou supprimer mes données</h1>
        <p>
          Votre demande arrive à l&rsquo;équipe de {name}, responsable de vos données. C&rsquo;est
          gratuit. Vous pouvez aussi écrire à <a href={`mailto:${dataEmail}`}>{dataEmail}</a>.
        </p>
        <DataRequestForm />
        <p className="hint">
          Tout savoir sur vos données :{' '}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </div>
      <PublicFooter />
    </div>
  );
}
