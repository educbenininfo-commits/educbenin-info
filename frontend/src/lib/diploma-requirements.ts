// Which second diploma (after the Baccalauréat) a foreign candidate must have
// authenticated, by category. The form used to ask every candidate for a
// Doctorat en Médecine, which a Licence or Cycle I candidate cannot have.
import {
  CATEGORIE_FSS_DES_ID,
  CATEGORIE_FSS_MASTER_ID,
  CATEGORIE_INMES_CYCLE2_ID,
} from '@/lib/server/schools/reference-ids';

export const DOCTORAT = 'Doctorat en Médecine';

export function isDesCategorie(categorieId: string | null | undefined): boolean {
  // Rows without a category predate the multi-school extension: all D.E.S.
  return !categorieId || categorieId === CATEGORIE_FSS_DES_ID;
}

/** null = the Baccalauréat alone is enough. */
export function secondDiplomaFor(categorieId: string | null | undefined): string | null {
  if (isDesCategorie(categorieId)) return DOCTORAT;
  if (categorieId === CATEGORIE_FSS_MASTER_ID || categorieId === CATEGORIE_INMES_CYCLE2_ID) {
    return 'Licence';
  }
  return null;
}

/** "Diplôme du Doctorat" / "Diplôme de Licence". */
export function secondDiplomaTitle(name: string | null | undefined): string {
  return !name || name === DOCTORAT ? 'Diplôme du Doctorat' : `Diplôme de ${name}`;
}
