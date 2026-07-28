import type { Mood } from "@kakicare/shared";

/**
 * Deterministic keyword-rule mood tagger backing the mock LlmClient.
 * `low` before `cheerful` so "good morning… but very tired" tags low.
 */

const LOW_RE =
  /tired|pain|sore|boring|lonely|nobody|sad|haiz|没人|沒|无聊|累|痛|不开心|不好/i;
const CHEERFUL_RE =
  /good|great|happy|walk|friend|kopitiam|开心|很好|不错|太好了|好啊/i;

export function tagMood(text: string): Mood {
  if (LOW_RE.test(text)) {
    return { moodTag: "low", note: "Sounded a bit tired and quiet." };
  }
  if (CHEERFUL_RE.test(text)) {
    return { moodTag: "cheerful", note: "Sounded bright and chatty." };
  }
  return { moodTag: "ok", note: "Sounded steady, nothing special." };
}
