import { describe, it, expect } from 'vitest';
import { loginErrorMessage, loginReasonMessage, gateRefusal } from './login-messages';
import { ApiError } from './api';

const err = (status: number, code = '') => new ApiError(status, code, code ? { error: code } : {});

describe('loginErrorMessage', () => {
  it.each([
    [401, 'INVALID_CREDENTIALS', /mot de passe incorrect/i],
    [403, 'EMAIL_NOT_VERIFIED', /pas encore confirmée/i],
    [403, 'ACCOUNT_SUSPENDED', /suspendu/i],
    [423, 'LOCKED_OUT', /bloqué/i],
    [429, 'TOO_MANY_LOGIN_ATTEMPTS', /trop de tentatives/i],
    [503, 'WHATEVER_NEW', /indisponible/i],
    [0, '', /connexion internet/i],
  ])('explains %s %s without showing the code', (status, code, expected) => {
    const message = loginErrorMessage(err(status, code));
    expect(message).toMatch(expected);
    expect(message).not.toMatch(/[A-Z]+_[A-Z]+/);
  });
});

describe('back-office gate', () => {
  it('says why the visitor was sent back to the login screen', () => {
    expect(gateRefusal(err(403, 'FORBIDDEN'))).toBe('acces');
    expect(gateRefusal(err(503))).toBe('indisponible');
    expect(gateRefusal(new Error('x'))).toBe('indisponible');
    expect(gateRefusal(err(401))).toBeNull();
  });
  it('turns the reason into a message and ignores unknown values', () => {
    expect(loginReasonMessage('acces')).toMatch(/pas accès/);
    expect(loginReasonMessage('indisponible')).toMatch(/indisponible/);
    expect(loginReasonMessage('<b>x</b>')).toBeNull();
    expect(loginReasonMessage(null)).toBeNull();
  });
});
