import { describe, it, expect } from 'vitest';
import { parsePaye } from './payment-input';

describe('parsePaye', () => {
  it('accepts an amount between 0 and the total due', () => {
    expect(parsePaye('25000', 50000)).toEqual({ ok: true, value: 25000 });
    expect(parsePaye('50000', 50000)).toEqual({ ok: true, value: 50000 });
    expect(parsePaye('', 50000)).toEqual({ ok: true, value: 0 });
  });
  it.each(['999999', '-500', '12.5', 'abc'])('refuses %s with a message', (v) => {
    const r = parsePaye(v, 50000);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message.length).toBeGreaterThan(10);
  });
});
