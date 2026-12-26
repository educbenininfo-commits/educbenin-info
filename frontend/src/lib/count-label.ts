const WORDS = ['', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix'];

/** "Deux établissements", "27 spécialités": titles that follow the real number of items. */
export function countLabel(n: number, singular: string, plural: string, feminine = false): string {
  const word = n === 1 && feminine ? 'Une' : WORDS[n] || String(n);
  return `${word} ${n > 1 ? plural : singular}`;
}
