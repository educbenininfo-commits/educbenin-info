// Checks shared by the public forms and the routes that store their answers.

const MIN_YEAR = 1900;
/** Nobody holding a Baccalauréat is younger than this. */
const MIN_CANDIDATE_AGE = 14;

/** "JJ/MM/AAAA", a day that exists, and an age a candidate can have. */
export function isValidBirthDate(value: string, now: Date = new Date()): boolean {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!m) return false;
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(year, month - 1, day);
  if (d.getDate() !== day || d.getMonth() !== month - 1 || year < MIN_YEAR) return false;
  return d <= new Date(now.getFullYear() - MIN_CANDIDATE_AGE, now.getMonth(), now.getDate());
}

/** Four digits, not in the future. */
export function isValidGraduationYear(value: string, now: Date = new Date()): boolean {
  if (!/^\d{4}$/.test(value.trim())) return false;
  const year = Number(value);
  return year >= MIN_YEAR && year <= now.getFullYear();
}
