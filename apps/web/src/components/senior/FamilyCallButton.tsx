"use client";

import { t, type Lang } from "@kakicare/shared";
import { getCallClient } from "@/lib/call-client";
import { getVoicePlayer } from "@/lib/voice";

export function FamilyCallButton({
  lang,
  caregiverName,
}: {
  lang: Lang;
  caregiverName: string;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        getVoicePlayer().warmup();
        void getCallClient("senior").start();
      }}
      className="min-h-[7.5rem] w-full rounded-3xl bg-safe text-senior-lg font-bold text-white active:scale-95"
    >
      📞 {t(lang, "senior.family.call").replace("{name}", caregiverName)}
      <span className="block text-senior-body font-normal">
        {t("en", "senior.family.call").replace("{name}", caregiverName)}
      </span>
    </button>
  );
}
