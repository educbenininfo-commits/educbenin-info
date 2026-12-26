import { describe, it, expect } from 'vitest';
import { countLabel } from './count-label';

describe('countLabel', () => {
  it('writes small numbers in words, with agreement', () => {
    expect(countLabel(1, 'établissement', 'établissements')).toBe('Un établissement');
    expect(countLabel(1, 'catégorie', 'catégories', true)).toBe('Une catégorie');
    expect(countLabel(4, 'catégorie', 'catégories', true)).toBe('Quatre catégories');
  });
  it('uses digits above ten', () => {
    expect(countLabel(27, 'spécialité', 'spécialités', true)).toBe('27 spécialités');
  });
});
