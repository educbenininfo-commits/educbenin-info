import { describe, it, expect } from 'vitest';
import { ApiError } from './api';
import { saveErrorMessage } from './save-messages';

describe('saveErrorMessage', () => {
  it('tells a refused right, a refused value and an outage apart', () => {
    expect(saveErrorMessage(new ApiError(403, 'x'))).toMatch(/lecture seule/);
    expect(saveErrorMessage(new ApiError(400, 'x'))).toMatch(/valide/);
    expect(saveErrorMessage(new ApiError(0, 'x'))).toMatch(/Réessayez/);
  });
});
