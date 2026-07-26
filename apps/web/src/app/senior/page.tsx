import { t } from "@kakicare/shared";

export default function SeniorHome() {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-4">
      <h1 className="text-senior-lg font-bold">{t("zh", "senior.home.greeting")}</h1>
      <p className="text-senior-body">{t("en", "senior.home.greeting")}</p>
    </main>
  );
}
