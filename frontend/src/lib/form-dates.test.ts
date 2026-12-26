import { describe, it, expect } from 'vitest';
import { isValidBirthDate, isValidGraduationYear } from './form-dates';

const now = new Date(2026, 11, 26);

describe('isValidBirthDate', () => {
  it('accepts a real past date', () => {
    expect(isValidBirthDate('14/03/1988', now)).toBe(true);
    expect(isValidBirthDate('29/02/2000', now)).toBe(true);
  });
  it.each(['01/01/2090', '26/12/2026', '01/01/2020', '31/02/1990', '14/03/1850', 'abcd', '1/2/90'])(
    'refuses %s',
    (v) => expect(isValidBirthDate(v, now)).toBe(false),
  );
});

describe('isValidGraduationYear', () => {
  it('accepts a four-digit year up to the current one', () => {
    expect(isValidGraduationYear('2013', now)).toBe(true);
    expect(isValidGraduationYear('2026', now)).toBe(true);
  });
  it.each(['abcd', '2027', '1890', '20133', '99', ''])('refuses "%s"', (v) =>
    expect(isValidGraduationYear(v, now)).toBe(false),
  );
});
