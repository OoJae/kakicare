/**
 * The 3-low-days gentle note (guide §1.3: "gentle caregiver note (never
 * alarmist)"). No alarm words, no diagnosis language, no exclamation marks.
 */
export function composeMoodAlert(seniorName: string): {
  title: string;
  body: string;
} {
  return {
    title: `${seniorName} has sounded a bit low these few days`,
    body: `His last three morning check-ins sounded quiet — nothing serious, and he's still chatting with Kaki every day. A phone call or a short visit from you would probably brighten him right up.`,
  };
}
