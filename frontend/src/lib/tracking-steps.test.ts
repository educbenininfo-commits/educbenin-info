import { describe, it, expect } from 'vitest';
import { trackingSteps, type TrackingInput } from './tracking-steps';

const steps = (over: Partial<TrackingInput> = {}) =>
  trackingSteps({ stage: 1, authStatus: 'todo', ecoleNom: 'FSS', ...over });
const text = (over: Partial<TrackingInput>, n: number) => steps(over).find((s) => s.n === n)!.desc;

describe('trackingSteps', () => {
  it('leaves the authentication step out when the candidate does not go through it', () => {
    expect(steps({ authStatus: 'skipped', stage: 3 }).map((s) => s.n)).toEqual([1, 3, 4, 5]);
    expect(steps({ stage: 3 }).map((s) => s.n)).toEqual([1, 2, 3, 4, 5]);
  });

  it('never announces an upcoming step as already done', () => {
    expect(text({ stage: 1 }, 2)).toMatch(/vous recevrez/i);
    expect(text({ stage: 1 }, 4)).toMatch(/sera déposé/);
    expect(text({ stage: 1 }, 5)).toMatch(/sera/);
  });

  it('only says the authentication link was sent once it was', () => {
    expect(text({ stage: 2, authStatus: 'todo' }, 2)).toMatch(/vous recevrez/i);
    expect(text({ stage: 2, authStatus: 'sent' }, 2)).toMatch(/vous a été envoyé/);
    expect(text({ stage: 2, authStatus: 'submitted' }, 2)).toMatch(/bien reçu/);
  });

  it('does not claim an authentication took place when no form was sent', () => {
    expect(text({ stage: 3, authStatus: 'todo' }, 2)).toMatch(/Aucune démarche/);
    expect(text({ stage: 3, authStatus: 'submitted' }, 2)).toMatch(/terminée/);
  });

  it('names the school of the dossier, not always the FSS', () => {
    expect(text({ stage: 4, ecoleNom: 'INMeS' }, 4)).toContain(
      'auprès de votre établissement (INMeS)',
    );
    expect(text({ stage: 4, ecoleNom: 'FSS' }, 4)).toContain('auprès de votre établissement (FSS)');
    expect(text({ stage: 4, ecoleNom: null }, 4)).toContain('auprès de votre établissement');
  });
});
