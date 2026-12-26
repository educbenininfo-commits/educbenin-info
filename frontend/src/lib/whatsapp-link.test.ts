import { describe, it, expect } from 'vitest';
import { linkError } from './whatsapp-link';

describe('linkError', () => {
  it('accepts an empty value or an https link', () => {
    expect(linkError('')).toBeNull();
    expect(linkError('https://chat.whatsapp.com/AbC')).toBeNull();
  });
  it.each(['chat.whatsapp.com/AbC', 'bonjour', 'javascript:alert(1)', 'https://'])(
    'explains why %s is refused',
    (v) => expect(linkError(v)).toMatch(/https:\/\//),
  );
});
