import { describe, it, expect } from 'vitest';
import { buildDataRequest, dataRequestErrors, type DataRequestInput } from './data-request';

const valid: DataRequestInput = {
  kind: 'suppression',
  nom: ' Awa Test ',
  reference: ' eb-122026-001 ',
  email: 'awa@example.com',
  telephone: '+229',
  details: '',
};

describe('data request', () => {
  it('accepts a request with a choice, a name and an e-mail', () => {
    expect(dataRequestErrors(valid)).toEqual({});
  });

  it('asks for the choice, the name and a way to answer', () => {
    const errors = dataRequestErrors({ ...valid, kind: null, nom: ' ', email: '' });
    expect(Object.keys(errors).sort()).toEqual(['contact', 'kind', 'nom']);
  });

  it('accepts a WhatsApp number instead of an e-mail', () => {
    expect(dataRequestErrors({ ...valid, email: '', telephone: '+2290167000000' })).toEqual({});
  });

  it('refuses a broken e-mail', () => {
    expect(dataRequestErrors({ ...valid, email: 'awa@' })).toHaveProperty('contact');
  });

  it('asks what to correct when a correction is requested', () => {
    expect(dataRequestErrors({ ...valid, kind: 'correction' })).toHaveProperty('details');
  });

  it('gives the team a clear subject and the file number', () => {
    expect(buildDataRequest(valid)).toEqual({
      nom: 'Awa Test',
      email: 'awa@example.com',
      sujet: 'Données personnelles : suppression (EB-122026-001)',
      message: 'Demande : supprimer mes données.\nRéférence du dossier : EB-122026-001',
    });
  });
});
