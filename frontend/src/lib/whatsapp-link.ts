/** Message to show when a group link can't be saved, null when it can (empty = no link). */
export function linkError(value: string): string | null {
  const v = value.trim();
  if (!v || (/^https:\/\/[^\s/]+\.[^\s/]+/.test(v) && URL.canParse(v))) return null;
  return 'Lien invalide : collez le lien complet, qui commence par https://';
}
