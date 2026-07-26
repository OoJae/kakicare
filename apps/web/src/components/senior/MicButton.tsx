import { t } from "@kakicare/shared";

/**
 * Giant push-to-talk button (guide §7: ≥64px targets — this one is 176px).
 * Phase 0: static; audio capture arrives in Phase 2.
 */
export function MicButton() {
  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        aria-label={t("en", "senior.home.holdToTalk")}
        className="flex h-44 w-44 min-h-touch min-w-touch items-center justify-center rounded-full bg-kaki text-7xl text-white shadow-lg active:scale-95"
      >
        🎤
      </button>
      <p className="text-senior-body font-medium">
        {t("zh", "senior.home.holdToTalk")} · {t("en", "senior.home.holdToTalk")}
      </p>
    </div>
  );
}
