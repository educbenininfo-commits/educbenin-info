import { describe, it, expect } from 'vitest';
import { trackingStageState } from './tracking-stage';

describe('trackingStageState', () => {
  it('marks past, current and upcoming stages', () => {
    expect([1, 2, 3, 4, 5].map((n) => trackingStageState(n, 3))).toEqual([
      'done',
      'done',
      'now',
      'next',
      'next',
    ]);
  });

  it('marks the final stage as done once reached, so the proof of deposit shows', () => {
    expect(trackingStageState(5, 5)).toBe('done');
  });
});
