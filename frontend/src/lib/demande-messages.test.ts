import { describe, it, expect } from 'vitest';
import { DossierApiError } from './dossiers-public-api';
import { sendErrorMessage } from './demande-messages';

const msg = (status: number, code = '') => sendErrorMessage(new DossierApiError(status, code, ''));

describe('sendErrorMessage', () => {
  it('explains a size refusal even when the host answers without a code', () => {
    expect(msg(413)).toMatch(/4 Mo/);
    expect(msg(413, 'FILE_TOO_LARGE')).toBe(msg(413));
  });
  it('says to wait after too many tries', () => {
    expect(msg(429, 'TOO_MANY_REQUESTS')).toMatch(/une heure/);
  });
  it('does not blame the candidate for a failure on our side', () => {
    for (const s of [500, 502, 503]) {
      expect(msg(s)).toMatch(/de notre côté/);
      expect(msg(s)).not.toMatch(/vérifiez vos informations/i);
    }
  });
  it('says what to do when the private link no longer works', () => {
    expect(msg(410, 'TOKEN_EXPIRED')).toMatch(/expiré.*nouveau/);
    expect(msg(409, 'TOKEN_ALREADY_SUBMITTED')).toMatch(/déjà/);
    expect(msg(409, 'TOKEN_WRONG_STAGE')).toMatch(/plus valable/);
    expect(msg(404, 'TOKEN_INVALID')).toMatch(/plus valable/);
  });
  it('talks about the connection when nothing answered', () => {
    expect(sendErrorMessage(new TypeError('x'))).toMatch(/connexion/);
    expect(msg(0, 'TIMEOUT')).toMatch(/connexion/);
  });
});
