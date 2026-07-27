import { t } from "@kakicare/shared";
import Link from "next/link";

/**
 * Home-screen mic: navigates to the check screen with the record button
 * emphasized (DECISIONS V1 — free-form home utterances need the Phase 3
 * orchestrator; until then the mic IS "check a message by voice").
 */
export function MicButton() {
  return (
    <div className="flex flex-col items-center gap-3">
      <Link
        href="/senior/check?voice=1"
        aria-label={t("en", "senior.home.holdToTalk")}
        className="flex h-44 w-44 min-h-touch min-w-touch items-center justify-center rounded-full bg-kaki text-7xl text-white shadow-lg active:scale-95"
      >
        🎤
      </Link>
      <p className="text-senior-body font-medium">
        {t("zh", "senior.home.holdToTalk")} · {t("en", "senior.home.holdToTalk")}
      </p>
    </div>
  );
}
