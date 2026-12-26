import { describe, it, expect } from 'vitest';
import { secondDiplomaFor } from './diploma-requirements';

describe('secondDiplomaFor', () => {
  it('asks the Doctorat only for D.E.S.', () => {
    expect(secondDiplomaFor('cat-fss-des')).toBe('Doctorat en Médecine');
  });
  it.each(['cat-fss-master', 'cat-inmes-cycle2'])('asks a Licence for %s', (id) => {
    expect(secondDiplomaFor(id)).toBe('Licence');
  });
  it.each(['cat-fss-licence', 'cat-fss-medecine-pharmacie', 'cat-inmes-cycle1', 'new'])(
    'asks only the Bac for %s',
    (id) => expect(secondDiplomaFor(id)).toBeNull(),
  );
});
