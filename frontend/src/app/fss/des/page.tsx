// Écran "Dépôt du dossier de probatoire spécialité (D.E.S.)" — relocated
// from the old /accompagnement (which is now the Accompagnement hub, see
// 05-accompagnement-hub.md) to make room for it. Same DemandForm
// component, same tarif; "pièces à fournir" now read from
// Categorie.piecesAFournir (back-office-editable) instead of a hardcoded
// list, per the École & WhatsApp pièces-à-fournir customization request.
export const dynamic = 'force-dynamic';

import { cachedGetCategorieById } from '@/lib/server/public-cache';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DemandFormPage } from '@/components/demande/DemandFormPage';
import { Notice } from '@/components/ui/Notice';
import { SPECIALTIES } from '@/lib/specialties';
import { CATEGORIE_FSS_DES_ID } from '@/lib/server/schools/reference-ids';

export const metadata: Metadata = {
  title: 'Dépôt du dossier de probatoire spécialité — D.E.S.',
  description:
    'Pièces à fournir, tarif, et formulaire de demande pour votre dossier de probatoire spécialité FSS/UAC — spécialité, informations personnelles, pièces & envoi.',
  alternates: { canonical: '/fss/des' },
};

export default async function DemandeDesPage() {
  const categorie = await cachedGetCategorieById(CATEGORIE_FSS_DES_ID);
  if (!categorie) notFound();

  return (
    <DemandFormPage
      activeNav="ecole-fss"
      ecoleNom={categorie.ecoleNom}
      eyebrow="FSS · Accompagnement"
      title="Dépôt du dossier de probatoire spécialité"
      lead="Nous rassemblons, vérifions et déposons votre dossier auprès de la FSS, et accompagnons l’authentification de vos diplômes."
      piecesLegend={categorie.piecesLegend}
      pieces={categorie.piecesAFournir}
      infoCallout={
        <Notice tone="warn">
          <strong>Plusieurs spécialités ?</strong> Les pièces 1 et 2 doivent être établies pour
          chaque spécialité demandée, sous peine de rejet du dossier.
        </Notice>
      }
      tarifDepart={categorie.tarifDepart}
      supplement={categorie.supplementSpecialite}
      tarifNote="Le total s’affiche pendant la demande."
      categorieId={null}
      choices={SPECIALTIES.map((s) => ({ id: s.code, label: s.name }))}
      multiple
      choiceNoun={{ one: 'une spécialité', many: 'spécialités' }}
      independenceSuffix="la FSS"
    />
  );
}
