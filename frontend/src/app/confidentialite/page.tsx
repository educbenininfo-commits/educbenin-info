// Politique de confidentialité. Each statement describes what the code really
// does: check the forms, lib/server and legal-info.ts before changing one.
export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/public/LegalPage';
import { DRAFT_DAYS } from '@/lib/demande-draft';
import { LEGAL_INFO } from '@/lib/legal-info';
import { MAX_UPLOAD_MB } from '@/lib/upload-limits';

export const metadata: Metadata = {
  title: 'Politique de confidentialité',
  alternates: { canonical: '/confidentialite' },
};

export default function ConfidentialitePage() {
  const { publisher, site, providers, fileRetention, apdpDeclaration } = LEGAL_INFO;
  const mail = <a href={`mailto:${publisher.dataEmail}`}>{publisher.dataEmail}</a>;
  return (
    <LegalPage
      active="confidentialite"
      title="Politique de confidentialité"
      intro={
        <p>
          Cette page explique quelles informations nous demandons sur {site.label}, pourquoi, qui
          peut les voir et comment les faire corriger ou supprimer. Elle s&rsquo;appuie sur la loi
          n° 2017-20 du 20 avril 2018 portant Code du numérique en République du Bénin.
        </p>
      }
      sections={[
        {
          title: 'Responsable de vos données',
          body: (
            <>
              <p>
                <strong>{publisher.name}</strong>, {publisher.legalForm}, exploitée par{' '}
                {publisher.owner}, est responsable du traitement de vos données.
              </p>
              <p>Adresse : {publisher.address}.</p>
              <p>E-mail pour vos données : {mail}.</p>
              {apdpDeclaration && <p>Déclaration auprès de l&rsquo;APDP : {apdpDeclaration}.</p>}
            </>
          ),
        },
        {
          title: 'Ce que nous demandons',
          body: (
            <ul>
              <li>
                <strong>Pour déposer une demande</strong> : nom, prénom, nationalité, numéro
                WhatsApp, école et filière ou spécialités choisies.
              </li>
              <li>
                <strong>Votre dossier en PDF</strong>, avec les pièces de votre liste. Selon la
                filière : acte de naissance, certificat de nationalité, diplômes ou attestations,
                curriculum vitae, lettres, quittances, photos d&rsquo;identité, certificat médical
                pour les personnes en situation de handicap.
              </li>
              <li>
                <strong>Pour faire authentifier un diplôme</strong>, si votre démarche le demande :
                date et lieu de naissance, nationalité, adresse, type et numéro de pièce
                d&rsquo;identité, e-mail, téléphone, diplômes et leurs traductions, établissements
                et années d&rsquo;obtention. Si l&rsquo;authentification est déjà faite, nous
                demandons seulement la preuve.
              </li>
              <li>
                <strong>Pendant le suivi</strong> : étape du dossier, messages, demandes de
                correction, motif de refus, fiche d&rsquo;inscription, preuve de dépôt, montant dû,
                montant payé et moyen de paiement. Le site ne reçoit aucun paiement ni numéro de
                carte.
              </li>
              <li>
                <strong>Si vous nous écrivez</strong> : votre nom, le moyen de vous répondre et
                votre message.
              </li>
              <li>
                <strong>Pendant votre visite</strong> : pages vues, site d&rsquo;où vous venez,
                pays, type d&rsquo;appareil et un numéro de visiteur tiré au hasard. Votre adresse
                IP n&rsquo;est pas gardée dans ces statistiques. Elle sert un court moment à bloquer
                les envois abusifs.
              </li>
            </ul>
          ),
        },
        {
          title: 'Pourquoi',
          body: (
            <ul>
              <li>Vérifier, compléter, déposer et suivre votre dossier.</li>
              <li>Faire authentifier vos diplômes quand la démarche le demande.</li>
              <li>Vous prévenir de l&rsquo;avancement et répondre à vos messages.</li>
              <li>Suivre les sommes dues et réglées.</li>
              <li>Protéger le site et savoir quelles pages sont utiles.</li>
            </ul>
          ),
        },
        {
          title: 'Sur quelle base',
          body: (
            <p>
              Vous donnez votre accord en cochant une case avant l&rsquo;envoi de votre demande. Vos
              informations servent aussi à rendre le service que vous demandez. Vous pouvez retirer
              votre accord à tout moment : nous ne pourrons alors plus continuer votre dossier.
            </p>
          ),
        },
        {
          title: 'Qui peut les voir',
          body: (
            <>
              <ul>
                <li>
                  <strong>Notre équipe</strong>, avec un compte personnel et des droits limités.
                </li>
                <li>
                  <strong>Les organismes de votre démarche</strong> (FSS, INMeS, UAC et son portail
                  d&rsquo;inscription, organismes qui authentifient les diplômes), seulement pour
                  les pièces nécessaires.
                </li>
                <li>
                  <strong>Les autorités publiques</strong>, si la loi l&rsquo;exige.
                </li>
              </ul>
              <p>Vos données ne sont ni vendues ni louées, et ne servent pas à la publicité.</p>
            </>
          ),
        },
        {
          title: 'Nos prestataires et leurs pays',
          body: (
            <>
              <p>Ces services font fonctionner le site pour nous :</p>
              <ul>
                {providers.map((p) => (
                  <li key={p.name}>
                    <strong>{p.name}</strong> : {p.role}. Pays : {p.place}.
                  </li>
                ))}
              </ul>
              <p>Vos données sont donc traitées en dehors du Bénin.</p>
            </>
          ),
        },
        {
          title: 'Combien de temps',
          body: (
            <ul>
              <li>
                {fileRetention ? (
                  <>
                    <strong>Dossiers et pièces</strong> : {fileRetention}.
                  </>
                ) : (
                  <>
                    <strong>Dossiers et pièces</strong> : ils ne sont pas supprimés automatiquement.
                    Vous pouvez demander leur suppression à tout moment.
                  </>
                )}
              </li>
              <li>
                <strong>Brouillon de votre demande</strong> : {DRAFT_DAYS} jours, uniquement sur
                votre appareil. Il est effacé dès que la demande est envoyée.
              </li>
              <li>
                <strong>Trace d&rsquo;une suppression</strong> : quand un dossier est supprimé,
                notre journal interne garde sa référence, le nom, le numéro WhatsApp et la date.
              </li>
            </ul>
          ),
        },
        {
          title: 'Ce qui reste sur votre appareil',
          body: (
            <p>
              Aucun cookie publicitaire. Votre navigateur garde vos choix d&rsquo;affichage, le pays
              de votre téléphone, la dernière référence de dossier, le numéro de visiteur et le
              brouillon de votre demande, pièces comprises. Sur un appareil partagé, terminez votre
              demande ou effacez le brouillon avant de partir.
            </p>
          ),
        },
        {
          title: 'Sécurité',
          body: (
            <ul>
              <li>Vos pièces sont dans un espace privé, sans lien public.</li>
              <li>
                Seuls les membres autorisés de l&rsquo;équipe peuvent les ouvrir, avec un lien qui
                expire après 10 minutes.
              </li>
              <li>
                La page de suivi montre l&rsquo;état du dossier. Le seul document disponible est
                votre preuve de dépôt, à la fin.
              </li>
              <li>
                Le site vérifie le format et la taille de chaque fichier ({MAX_UPLOAD_MB} Mo au
                maximum) et les échanges sont chiffrés.
              </li>
              <li>Les actions de l&rsquo;équipe sur les dossiers sont enregistrées.</li>
            </ul>
          ),
        },
        {
          title: 'Vos droits',
          body: (
            <>
              <ul>
                <li>
                  <strong>Accès</strong> : savoir ce que nous avons sur vous et en recevoir une
                  copie.
                </li>
                <li>
                  <strong>Correction</strong> : faire changer une information fausse ou incomplète.
                </li>
                <li>
                  <strong>Opposition</strong> : refuser une utilisation de vos données.
                </li>
                <li>
                  <strong>Suppression</strong> : faire effacer vos données.
                </li>
              </ul>
              <p>
                La loi prévoit aussi la portabilité de vos données et la réparation d&rsquo;un
                préjudice.
              </p>
              <p>
                Faites votre demande sur la page <Link href="/mes-donnees">Mes données</Link> ou à{' '}
                {mail}. Nous pouvons vérifier votre identité avant de répondre, pour ne pas donner
                vos données à quelqu&rsquo;un d&rsquo;autre.
              </p>
            </>
          ),
        },
        {
          title: 'Faire une réclamation',
          body: (
            <p>
              Si notre réponse ne vous convient pas, vous pouvez saisir l&rsquo;Autorité de
              Protection des Données Personnelles (APDP) du Bénin :{' '}
              <a href="https://apdp.bj" target="_blank" rel="noopener noreferrer">
                apdp.bj
              </a>
              .
            </p>
          ),
        },
        {
          title: 'Changements',
          body: (
            <p>
              Cette page peut évoluer avec le service ou la loi. La date de mise à jour est indiquée
              en haut.
            </p>
          ),
        },
      ]}
    />
  );
}
