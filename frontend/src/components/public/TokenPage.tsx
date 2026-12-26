import type { ReactNode } from 'react';
import Link from 'next/link';
import { CircleCheck, Hourglass, Link2Off } from 'lucide-react';
import { EducBeninLogo } from '@/components/theme/EducBeninLogo';

/** Pages opened from a private link sent on WhatsApp: logo only, no menu. */
export function TokenPage({ children }: { children: ReactNode }) {
  return (
    <div className="prod">
      <div className="nav-bleed">
        <div className="p-nav pw" style={{ justifyContent: 'center' }}>
          <Link href="/" className="p-logo">
            <EducBeninLogo height={32} />
          </Link>
        </div>
      </div>
      {children}
    </div>
  );
}

const ICONS = { ok: CircleCheck, off: Link2Off, wait: Hourglass };

/** One message and what to do next. */
export function TokenMessage({
  kind,
  title,
  children,
}: {
  kind: keyof typeof ICONS;
  title: string;
  children?: ReactNode;
}) {
  const Icon = ICONS[kind];
  return (
    <TokenPage>
      <div className="section pw">
        <div className="panel token-msg" role="status">
          <span className={`icon-chip ${kind === 'ok' ? 'success' : ''}`}>
            <Icon />
          </span>
          <h1>{title}</h1>
          {children}
          {kind !== 'wait' && (
            <Link href="/suivre-mon-dossier" className="btn btn-primary">
              Suivre mon dossier
            </Link>
          )}
        </div>
      </div>
    </TokenPage>
  );
}
