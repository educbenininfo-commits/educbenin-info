// Mentions légales. Every official detail comes from lib/legal-info.ts.
export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/public/LegalPage';
import { LEGAL_INFO, publisherWhatsappLink } from '@/lib/legal-info';

export const metadata: Metadata = {
  title: 'Mentions légales',
  alternates: { canonical: '/mentions-legales' },
};

export default function MentionsLegalesPage() {
  const { publisher, host, site } = LEGAL_INFO;
  return (
    <LegalPage
      active="mentions"
      title="Mentions légales"
      sections={[
        {
          title: 'Éditeur du site',
          body: (
            <>
              <p>
                Le site {site.label} ({site.name}) est édité et exploité par{' '}
                <strong>{publisher.name}</strong>.
              </p>
              <dl>
                <dt>Nom commercial</dt>
                <dd>{publisher.name}</dd>
                <dt>Forme juridique</dt>
                <dd>{publisher.legalForm}</dd>
                <dt>Exploitant</dt>
                <dd>{publisher.owner}</dd>
                <dt>RCCM</dt>
                <dd>
                  {publisher.rccm} ({publisher.rccmRegistry})
                </dd>
                <dt>IFU</dt>
                <dd>{publisher.ifu}</dd>
                <dt>Adresse</dt>
                <dd>{publisher.address}</dd>
              </dl>
            </>
          ),
        },
        {
          title: 'Directeur de la publication',
          body: <p>{publisher.publicationDirector}</p>,
        },
        {
          title: 'Contacter l’éditeur',
          body: (
            <>
              <dl>
                <dt>Téléphone et WhatsApp</dt>
                <dd>
                  <a href={publisherWhatsappLink()} target="_blank" rel="noopener noreferrer">
                    {publisher.phone}
                  </a>
                </dd>
                <dt>E-mail</dt>
                <dd>
                  <a href={`mailto:${publisher.email}`}>{publisher.email}</a>
                </dd>
              </dl>
              <p>
                Pour une question sur un dossier, passez plutôt par la page{' '}
                <Link href="/contact">Contact</Link>.
              </p>
            </>
          ),
        },
        {
          title: 'Hébergeur',
          body: (
            <p>
              {host.name}, {host.address}. Site :{' '}
              <a href={host.url} target="_blank" rel="noopener noreferrer">
                {host.label}
              </a>
              .
            </p>
          ),
        },
        {
          title: 'Un service indépendant',
          body: (
            <p>
              {site.name} est un service privé. Il n&rsquo;a aucun lien ni mandat officiel avec la
              Faculté des Sciences de la Santé (FSS), l&rsquo;Institut National Médico-Sanitaire
              (INMeS) ou l&rsquo;Université d&rsquo;Abomey-Calavi (UAC). Leurs noms et le portail
              cuo.sigan-uac.bj sont cités seulement pour informer le candidat. Voir la page{' '}
              <Link href="/non-affiliation">Non-affiliation</Link>.
            </p>
          ),
        },
        {
          title: 'Propriété intellectuelle',
          body: (
            <p>
              Les textes, le logo, les images et la structure du site sont protégés. Toute
              reproduction sans autorisation est interdite, sauf exceptions prévues par la loi.
            </p>
          ),
        },
        {
          title: 'Données personnelles',
          body: (
            <p>
              Leur utilisation est expliquée dans la{' '}
              <Link href="/confidentialite">politique de confidentialité</Link>. Pour demander une
              copie, une correction ou une suppression, utilisez la page{' '}
              <Link href="/mes-donnees">Mes données</Link>.
            </p>
          ),
        },
        {
          title: 'Droit applicable',
          body: (
            <p>
              Ces mentions sont soumises au droit béninois. Les règles du service figurent dans les{' '}
              <Link href="/cgu-cgv">conditions générales</Link>.
            </p>
          ),
        },
      ]}
    />
  );
}
