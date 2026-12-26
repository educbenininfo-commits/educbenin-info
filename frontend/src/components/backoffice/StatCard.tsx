import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';

export function StatCard({
  label,
  value,
  icon: Icon,
  chip = '',
  caption,
  featured = false,
  href,
  onClick,
}: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  /** icon-chip colour modifier: '', 'gold', 'success', 'danger', 'warning', 'violet' */
  chip?: string;
  caption?: React.ReactNode;
  featured?: boolean;
  /** Opens the list behind the figure. */
  href?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="top">
        <span className="lbl">{label}</span>
        <span className={`icon-chip ${chip}`}>
          <Icon />
        </span>
      </span>
      <span className="val">{value}</span>
      {caption && <span className="cap">{caption}</span>}
    </>
  );
  const className = `stat-card${featured ? ' featured' : ''}`;
  if (onClick)
    return (
      <button type="button" className={className} onClick={onClick}>
        {body}
      </button>
    );
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
