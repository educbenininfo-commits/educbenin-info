import type { ReactNode } from 'react';
import { PublicNav } from '@/components/public/PublicNav';
import { PublicBottomNav } from '@/components/public/PublicBottomNav';
import { DisclaimerBar } from '@/components/public/DisclaimerBar';
import { PublicFooter } from '@/components/public/PublicFooter';
import { DemandeWizard, type Choice } from '@/components/demande/DemandeWizard';
import { Notice } from '@/components/ui/Notice';
import { fmtF2 } from '@/lib/format';

/** « Avant de commencer » (pieces, price, duration), then the form itself. */
export function DemandFormPage({
  activeNav,
  ecoleNom,
  eyebrow,
  title,
  lead,
  piecesLegend,
  pieces,
  infoCallout,
  tarifDepart,
  supplement = null,
  tarifNote,
  categorieId,
  choices,
  multiple = false,
  choiceNoun = { one: 'votre filière', many: 'filières' },
  independenceSuffix,
  duration = 'environ 5 minutes',
}: {
  activeNav: string;
  ecoleNom: string;
  eyebrow: string;
  title: string;
  lead: ReactNode;
  piecesLegend: ReactNode;
  pieces: string[];
  infoCallout?: ReactNode;
  tarifDepart: number | null;
  supplement?: number | null;
  tarifNote: ReactNode;
  categorieId: string | null;
  choices: Choice[];
  multiple?: boolean;
  choiceNoun?: { one: string; many: string };
  independenceSuffix: string;
  duration?: string;
}) {
  return (
    <div className="prod">
      <PublicNav active={activeNav} />
      <PublicBottomNav active={activeNav} />
      <DisclaimerBar ecoleNom={ecoleNom} />
      <DemandeWizard
        categorieId={categorieId}
        choices={choices}
        multiple={multiple}
        choiceNoun={choiceNoun}
        pieces={pieces}
        duration={duration}
        tarifDepart={tarifDepart}
        supplement={supplement}
        independenceSuffix={independenceSuffix}
      >
        <div className="page-head pw">
          <div className="k">{eyebrow}</div>
          <h1>{title}</h1>
          <p>{lead}</p>
        </div>
        <div className="pw before">
          <div className="cap-title">Avant de commencer</div>
          <div className="two-col" style={{ alignItems: 'start' }}>
            <div className="doc-card">
              <h3>Préparez ces pièces dans un seul PDF</h3>
              <p className="hint">Pas de PDF ? Vous pourrez photographier vos pièces.</p>
              {piecesLegend && <p className="hint legend">{piecesLegend}</p>}
              <ol>
                {pieces.map((piece, i) => (
                  <li key={i}>{piece}</li>
                ))}
              </ol>
            </div>
            <div className="before-side">
              {infoCallout}
              {tarifDepart !== null && (
                <div className="price-box">
                  <span className="hint">{multiple ? 'Pour une spécialité' : 'À partir de'}</span>
                  <div className="amt">{fmtF2(tarifDepart)}</div>
                  {supplement ? (
                    <span className="hint">
                      + {fmtF2(supplement)} par spécialité supplémentaire.
                    </span>
                  ) : null}
                  <span className="hint">{tarifNote}</span>
                </div>
              )}
              <Notice>
                Vous recevrez une référence pour suivre votre dossier, sans créer de compte.
                L’équipe Educ Bénin vous contactera ensuite sur WhatsApp pour la suite.
              </Notice>
            </div>
          </div>
        </div>
      </DemandeWizard>
      <PublicFooter currentEcoleNom={ecoleNom} />
    </div>
  );
}
