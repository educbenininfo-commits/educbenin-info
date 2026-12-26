import { MAX_UPLOAD_MB } from '@/lib/upload-limits';

/** Size limit stated up front, with a way to make a heavy file lighter. */
export function UploadHint({ several = false }: { several?: boolean }) {
  return (
    <p className="hint">
      PDF uniquement, {MAX_UPLOAD_MB}&nbsp;Mo au maximum{several ? ' pour tous les fichiers' : ''}.{' '}
      <a
        href="https://www.ilovepdf.com/fr/compresser_pdf"
        target="_blank"
        rel="noopener noreferrer"
      >
        Compresser un PDF trop lourd
      </a>
    </p>
  );
}
