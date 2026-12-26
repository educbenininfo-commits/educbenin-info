// Public page of a school added from the back-office (FSS and INMeS keep
// their own pages: static segments win over this dynamic one). Without it,
// a new school appeared in every menu with a link to a 404.
export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  cachedGetContactSettings,
  cachedGetEcoleBySlug,
  cachedListEcolesForGrid,
} from '@/lib/server/public-cache';
import { DisclaimerBar } from '@/components/public/DisclaimerBar';
import { PublicBottomNav } from '@/components/public/PublicBottomNav';
import { PublicFooter } from '@/components/public/PublicFooter';
import { PublicNav } from '@/components/public/PublicNav';
import { SimpleHero } from '@/components/public/SimpleHero';
import { SuggestionForm } from '@/components/public/SuggestionForm';
import { ecoleSlug } from '@/lib/ecole-display';
import { whatsappLink } from '@/lib/contact-display';

type Props = { params: Promise<{ ecole: string }> };

async function findEcole(params: Props['params']) {
  const { ecole: slug } = await params;
  // The list first: any unknown address lands here, and only real schools
  // should get their own cache entry.
  const known = (await cachedListEcolesForGrid()).some((e) => ecoleSlug(e.nom) === slug);
  return known ? cachedGetEcoleBySlug(slug) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ecole = await findEcole(params);
  if (!ecole) return { title: 'Page introuvable' };
  return {
    title: `École — ${ecole.nom}`,
    description: `Accompagnement Educ Bénin pour les candidats de l’établissement ${ecole.nom}.`,
    alternates: { canonical: `/${ecoleSlug(ecole.nom)}` },
  };
}

export default async function EcolePage({ params }: Props) {
  const ecole = await findEcole(params);
  if (!ecole) notFound();
  const contact = await cachedGetContactSettings();
  const hasCategories = ecole.categories.length > 0;

  return (
    <div className="prod">
      <PublicNav active="ecole-autre" />
      <PublicBottomNav active="ecole-autre" />
      <DisclaimerBar />

      <SimpleHero
        eyebrow="Établissement · UAC"
        title={ecole.description ?? ecole.nom}
        lead={
          hasCategories
            ? 'Retrouvez ci-dessous les catégories de cet établissement. Écrivez-nous sur WhatsApp pour préparer votre demande.'
            : 'Les filières de cet établissement seront bientôt disponibles sur Educ Bénin. Écrivez-nous sur WhatsApp pour être accompagné dès maintenant.'
        }
      />

      <div className="section-bleed">
        <div className="section pw">
          {hasCategories && (
            <div className="cat-grid" style={{ marginBottom: 28 }}>
              {ecole.categories.map((c) => (
                <div key={c.id} className="cat-card">
                  <span className="eyebrow-pill">{ecole.nom}</span>
                  <h3>{c.libelle}</h3>
                  <p>{c.description}</p>
                </div>
              ))}
            </div>
          )}
          <div className="hero-actions" style={{ marginTop: 0, marginBottom: 28 }}>
            <a
              href={whatsappLink(contact.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-lg"
            >
              Nous écrire sur WhatsApp
            </a>
            {ecole.lienWhatsappGeneral && (
              <a
                href={ecole.lienWhatsappGeneral}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-lg"
              >
                Groupe WhatsApp {ecole.nom}
              </a>
            )}
          </div>
          <SuggestionForm
            id="suggestion"
            title={`Suggérer une filière — ${ecole.nom}`}
            rechercheLabel="Filière recherchée"
            recherchePlaceholder={`Ex. : ${ecole.nom} — votre filière`}
          />
        </div>
      </div>

      <PublicFooter />
    </div>
  );
}
