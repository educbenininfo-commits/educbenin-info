/** References are stored as "EB-MMAAAA-NNN"; candidates type them in any case, with stray spaces. */
export function normalizeReference(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase();
}
