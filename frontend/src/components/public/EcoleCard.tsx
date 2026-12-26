import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ecoleBadge, ecoleDescription, ecoleHighlightPill, ecoleSlug } from '@/lib/ecole-display';
import type { EcoleForGrid } from '@/lib/server/schools/queries';

// School card of the home page and /ecoles. A school just added in the
// back-office has no category yet: it is announced as coming, not available.
export function EcoleCard({ ecole }: { ecole: EcoleForGrid }) {
  const available = ecole.categories.length > 0;
  return (
    <Link href={`/${ecoleSlug(ecole.nom)}`} className="ecole-card">
      <div className="badge">{ecoleBadge(ecole.nom)}</div>
      <h3>{ecole.description ?? ecole.nom}</h3>
      <p>{ecoleDescription(ecole.nom, ecole.categories)}</p>
      <div className="tags">
        {available ? (
          <>
            <span className="pill neutral">{ecoleHighlightPill(ecole.categories)}</span>
            <span className="pill ok">Accompagnement disponible</span>
          </>
        ) : (
          <span className="pill neutral">Bientôt disponible</span>
        )}
      </div>
      <span className="cta">
        {available ? `Voir les filières ${ecole.nom}` : `Voir la page ${ecole.nom}`}{' '}
        <ArrowRight size={16} />
      </span>
    </Link>
  );
}
