import { t, type Lang, type Risk } from "@kakicare/shared";

/** caution NEVER gets white text (AAA — globals.css tokens). */
const BANNER_STYLES: Record<Risk, string> = {
  HIGH: "bg-danger text-white",
  MEDIUM: "bg-caution text-caution-ink",
  LOW: "bg-caution text-caution-ink",
  SAFE: "bg-safe text-white",
};

export function VerdictBanner({
  risk,
  lang,
  dialectVoiceEnabled,
}: {
  risk: Risk;
  lang: Lang;
  dialectVoiceEnabled: boolean;
}) {
  // HIGH + non-English + dialect on → the on-screen Hokkien placeholder line
  // (guide §6.3): the hokkien i18n override carries transcript + romanization.
  const useHokkien = risk === "HIGH" && dialectVoiceEnabled && lang !== "en";
  const headline = useHokkien
    ? t("hokkien", "verdict.HIGH")
    : t(lang, `verdict.${risk}`);
  return (
    <div
      data-testid="verdict-banner"
      data-verdict={risk}
      className={`rounded-2xl p-6 text-center ${BANNER_STYLES[risk]}`}
    >
      <p className="text-senior-xl font-bold">{headline}</p>
      <p className="mt-1 text-senior-body opacity-90">{t("en", `verdict.${risk}`)}</p>
    </div>
  );
}
