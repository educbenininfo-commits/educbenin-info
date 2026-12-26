export type TrackingStageState = 'done' | 'now' | 'next';

/** Stage 5 ("Dossier déposé avec succès") is the end of the journey, not a step in progress. */
export const FINAL_STAGE = 5;

export function trackingStageState(stage: number, active: number): TrackingStageState {
  if (stage < active || (stage === active && active === FINAL_STAGE)) return 'done';
  return stage === active ? 'now' : 'next';
}
