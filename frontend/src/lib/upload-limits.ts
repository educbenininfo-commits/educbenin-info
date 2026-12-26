// Size rules for candidate uploads. The host refuses any request over 4.5 MB
// before our code runs, so the whole request must stay under it.
export const MAX_UPLOAD_MB = 4;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export const TOO_LARGE_MESSAGE = `Votre fichier dépasse ${MAX_UPLOAD_MB} Mo. Compressez-le avec le lien « Compresser un PDF trop lourd », puis choisissez-le à nouveau.`;

export function formatBytes(bytes: number): string {
  const mo = bytes / (1024 * 1024);
  if (mo < 1) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${mo.toFixed(1).replace('.', ',')} Mo`;
}

/** Message to show under the field, or null when the file can be sent. */
export async function checkPdf(file: File): Promise<string | null> {
  if (file.size === 0) return 'Ce fichier est vide. Choisissez-en un autre.';
  if (file.size > MAX_UPLOAD_BYTES) return TOO_LARGE_MESSAGE;
  const head = await file.slice(0, 5).text();
  if (head !== '%PDF-') return "Ce fichier n'est pas un PDF. Choisissez un fichier PDF.";
  return null;
}

export function checkTotalSize(files: (File | null)[]): string | null {
  const total = files.reduce((sum, f) => sum + (f?.size ?? 0), 0);
  if (total <= MAX_UPLOAD_BYTES) return null;
  return `Vos fichiers font ${formatBytes(total)} ensemble, pour ${MAX_UPLOAD_MB} Mo au maximum. Compressez-les avec le lien « Compresser un PDF trop lourd », puis réessayez.`;
}
