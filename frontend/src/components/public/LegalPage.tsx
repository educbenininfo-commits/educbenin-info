import type { ReactNode } from 'react';
import { LEGAL_INFO } from '@/lib/legal-info';
import { PublicBottomNav } from './PublicBottomNav';
import { PublicFooter } from './PublicFooter';
import { PublicNav } from './PublicNav';

export interface LegalSection {
  title: string;
  body: ReactNode;
}

/** Numbered legal text. A `null` section (information not given yet) is left out. */
export function LegalPage({
  active,
  title,
  intro,
  sections,
}: {
  active: string;
  title: string;
  intro?: ReactNode;
  sections: (LegalSection | null)[];
}) {
  return (
    <div className="prod">
      <PublicNav active={active} />
      <PublicBottomNav active={active} />
      <div className="legal">
        <div className="k">Légal</div>
        <h1>{title}</h1>
        <div className="updated">Dernière mise à jour : {LEGAL_INFO.updatedAt}</div>
        {intro}
        {sections
          .filter((s) => s !== null)
          .map((s, i) => (
            <section key={s.title}>
              <h2>
                {i + 1}. {s.title}
              </h2>
              {s.body}
            </section>
          ))}
      </div>
      <PublicFooter />
    </div>
  );
}
