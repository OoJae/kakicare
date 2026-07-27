/**
 * Dignified caregiver copy for medication events — never alarmist (guide §12:
 * "augment family care, never replace it"). Used by the worker (escalation)
 * and the taken route (resolution).
 */

export function composeEscalationAlert(input: {
  seniorName: string;
  medName: string;
  timeLabel: string; // "8:00 pm"
  overdueMin: number;
}): { title: string; body: string } {
  const { seniorName, medName, timeLabel, overdueMin } = input;
  return {
    title: `${medName} ${timeLabel} dose not confirmed yet`,
    body: `${seniorName} hasn't confirmed his ${timeLabel} ${medName} yet (${overdueMin} min). Kaki is reminding him on his tablet — most times he's just busy. A quick call from you usually does the trick.`,
  };
}

export function composeResolutionAlert(input: {
  seniorName: string;
  medName: string;
  timeLabel: string;
}): { title: string; body: string } {
  const { seniorName, medName, timeLabel } = input;
  return {
    title: `${medName} taken — all okay now`,
    body: `${seniorName} just confirmed his ${timeLabel} ${medName}. All okay — nothing needed from you.`,
  };
}
