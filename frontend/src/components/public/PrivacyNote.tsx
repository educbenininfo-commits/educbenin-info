import { LEGAL_INFO } from '@/lib/legal-info';

/** Short sentence shown just before a form is sent. `purpose` completes "pour …". */
export function PrivacyNote({ purpose }: { purpose: string }) {
  return (
    <p className="hint">
      {LEGAL_INFO.publisher.name}, éditeur d&rsquo;Educ Bénin, utilise ces informations seulement
      pour {purpose}.{' '}
      <a href="/confidentialite" target="_blank" rel="noopener">
        Lire la politique de confidentialité
      </a>
      .
    </p>
  );
}
