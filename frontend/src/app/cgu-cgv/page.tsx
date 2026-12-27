// Conditions générales. Prices come from the back-office Tarifs screen, never
// from this file; publisher details and refund terms from lib/legal-info.ts.
export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/public/LegalPage';
import { fmtF2 } from '@/lib/format';
import { LEGAL_INFO } from '@/lib/legal-info';
import { cachedGetCategorieById, cachedPricesPublic } from '@/lib/server/public-cache';
import { CATEGORIE_FSS_DES_ID } from '@/lib/server/schools/reference-ids';
import { MAX_UPLOAD_MB } from '@/lib/upload-limits';

export const metadata: Metadata = {
  title: 'CGU / CGV',
  alternates: { canonical: '/cgu-cgv' },
};

export default async function CguCgvPage() {
  const [des, pricesPublic] = await Promise.all([
    cachedGetCategorieById(CATEGORIE_FSS_DES_ID),
    cachedPricesPublic(),
  ]);
  const prixDes = des?.tarifDepart;
  const supplement = des?.supplementSpecialite;
  const { publisher, site, refundTerms } = LEGAL_INFO;

  return (
    <LegalPage
      active="cgv"
      title="Conditions générales d’utilisation et de vente"
      intro={
        <p>
          Ces conditions s&rsquo;appliquent entre vous et {publisher.name}, {publisher.legalForm},
          qui édite et exploite {site.name} ({site.label}). Ses coordonnées figurent dans les{' '}
          <Link href="/mentions-legales">mentions légales</Link>.
        </p>
      }
      sections={[
        {
          title: 'Le service',
          body: (
            <>
              <p>
                {site.name} est un service payant d&rsquo;accompagnement administratif. Il aide le
                candidat à :
              </p>
              <ul>
                <li>réunir et vérifier ses pièces ;</li>
                <li>faire authentifier ses diplômes si sa démarche le demande ;</li>
                <li>s&rsquo;inscrire en ligne sur le portail officiel ;</li>
                <li>déposer son dossier ;</li>
                <li>suivre chaque étape.</li>
              </ul>
            </>
          ),
        },
        {
          title: 'Un service indépendant',
          body: (
            <p>
              {site.name} n&rsquo;est ni la FSS, ni l&rsquo;INMeS, ni l&rsquo;UAC, et n&rsquo;agit
              pas en leur nom. Vérifiez toujours les dates et les règles auprès des sources
              officielles. Voir la page <Link href="/non-affiliation">Non-affiliation</Link>.
            </p>
          ),
        },
        {
          title: 'Déposer un dossier',
          body: (
            <p>
              Vous n&rsquo;avez pas besoin de compte. Vous remplissez le formulaire, vous joignez
              vos pièces et vous cochez les cases d&rsquo;accord. Après l&rsquo;envoi, vous recevez
              une référence de dossier. Gardez-la : avec votre numéro WhatsApp, elle permet de
              suivre le dossier. Ne la donnez pas à d&rsquo;autres personnes.
            </p>
          ),
        },
        {
          title: 'Pièces acceptées',
          body: (
            <ul>
              <li>
                Le dossier est envoyé en un seul fichier PDF de {MAX_UPLOAD_MB} Mo au maximum.
              </li>
              <li>
                Vous pouvez aussi photographier vos pièces : le site les réunit en un PDF avant
                l&rsquo;envoi.
              </li>
              <li>Les pièces doivent être lisibles, complètes et authentiques.</li>
              <li>La liste à fournir est affichée sur la page de votre filière.</li>
            </ul>
          ),
        },
        {
          title: 'Suivi et corrections',
          body: (
            <p>
              L&rsquo;avancement est visible sur la page{' '}
              <Link href="/suivre-mon-dossier">Suivre mon dossier</Link>. Si une pièce ou une
              information ne va pas, l&rsquo;équipe peut vous envoyer un lien personnel pour la
              corriger. Restez joignable au numéro WhatsApp donné.
            </p>
          ),
        },
        {
          title: 'Refus d’un dossier',
          body: (
            <p>
              L&rsquo;équipe peut refuser un dossier, par exemple s&rsquo;il est incomplet,
              illisible ou contient une fausse pièce. Le motif est affiché sur la page de suivi. Ce
              refus vient d&rsquo;{site.name} : ce n&rsquo;est pas une décision de l&rsquo;école.
            </p>
          ),
        },
        {
          title: 'Tarifs et paiement',
          body: !pricesPublic ? (
            <p>
              Le montant dépend de chaque dossier et des pièces à traiter. L&rsquo;équipe vous le
              communique par WhatsApp après avoir reçu votre dossier, avant tout paiement. Aucun
              paiement ne se fait sur le site.
            </p>
          ) : (
            <p>
              Les tarifs sont en francs CFA. Ils sont affichés sur la page de chaque accompagnement
              ou communiqués par l&rsquo;équipe. Pour le probatoire spécialité (D.E.S.) :{' '}
              {prixDes != null ? fmtF2(prixDes) : 'tarif en vigueur'} pour une spécialité
              {supplement ? `, puis ${fmtF2(supplement)} par spécialité supplémentaire` : ''}. Aucun
              paiement ne se fait sur le site : les modalités sont données par WhatsApp.
            </p>
          ),
        },
        refundTerms && {
          title: 'Annulation et remboursement',
          body: (
            <>
              {refundTerms.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </>
          ),
        },
        {
          title: 'Vos engagements',
          body: (
            <ul>
              <li>Donner des informations exactes et des pièces authentiques.</li>
              <li>Répondre aux demandes de l&rsquo;équipe pour ne pas retarder le dossier.</li>
              <li>Pour plusieurs spécialités, préparer une demande et une lettre pour chacune.</li>
            </ul>
          ),
        },
        {
          title: 'Responsabilités',
          body: (
            <>
              <p>
                {publisher.name} s&rsquo;engage à mettre en œuvre les moyens raisonnables pour vous
                accompagner. L&rsquo;acceptation du dossier, le résultat d&rsquo;un concours et
                l&rsquo;authentification d&rsquo;un diplôme dépendent des autorités compétentes et
                ne sont pas garantis.
              </p>
              <p>
                {publisher.name} n&rsquo;est pas responsable de la décision ou du retard d&rsquo;un
                organisme, ni des conséquences d&rsquo;une information fausse donnée par le
                candidat.
              </p>
            </>
          ),
        },
        {
          title: 'Données personnelles',
          body: (
            <p>
              Elles sont utilisées comme expliqué dans la{' '}
              <Link href="/confidentialite">politique de confidentialité</Link>. Pour les voir, les
              corriger ou les supprimer : page <Link href="/mes-donnees">Mes données</Link>.
            </p>
          ),
        },
        {
          title: 'Changement des conditions',
          body: (
            <p>
              Ces conditions peuvent changer. Celles qui s&rsquo;appliquent sont celles affichées le
              jour de l&rsquo;envoi de votre demande.
            </p>
          ),
        },
        {
          title: 'Droit applicable',
          body: (
            <p>
              Ces conditions sont soumises au droit béninois. En cas de désaccord, nous cherchons
              d&rsquo;abord une solution amiable. Sinon, les tribunaux compétents du Bénin décident.
            </p>
          ),
        },
      ]}
    />
  );
}
