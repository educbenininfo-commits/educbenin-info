import { describe, expect, it } from 'vitest';
import { amountMessage, parseMontant } from './payment-input';

describe('parseMontant', () => {
  it('accepts an amount written with spaces', () => {
    expect(parseMontant('65 000', 0)).toEqual({ ok: true, value: 65000 });
  });
  it.each(['', '0', '-5', 'abc', '10,5'])('refuses « %s »', (v) => {
    expect(parseMontant(v, 0).ok).toBe(false);
  });
  it('refuses an amount below what is already paid', () => {
    expect(parseMontant('30000', 40000)).toMatchObject({
      ok: false,
      message: expect.stringContaining('déjà payé'),
    });
  });
});

describe('amountMessage', () => {
  it('names the candidate, the dossier and the amount', () => {
    const text = amountMessage({ prenom: 'Awa', reference: 'EB-122026-001', total: 65000 });
    expect(text).toContain('Bonjour Awa');
    expect(text).toContain('EB-122026-001');
    expect(text).toContain('65 000 FCFA');
  });
});
