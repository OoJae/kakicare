/**
 * Voice-mirroring placeholder (guide §7: every action voiced + shown).
 * TODO(phase2): real TTS playback + Hokkien phrase-bank clip via phraseId.
 * Until then, aria-live at least serves screen readers honestly.
 */
export function SpeakOnMount({
  text,
  phraseId,
}: {
  text: string;
  phraseId?: string;
}) {
  return (
    <p aria-live="assertive" className="sr-only" data-phrase-id={phraseId}>
      {text}
    </p>
  );
}
