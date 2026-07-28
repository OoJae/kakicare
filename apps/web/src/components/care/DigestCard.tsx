import { t } from "@kakicare/shared";

/** Daily digest card (guide §7 dashboard spec) — server-rendered, template-guarded. */
export function DigestCard({ digest }: { digest: string }) {
  return (
    <section
      data-testid="digest-card"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <h2 className="text-sm font-medium text-slate-500">
        {t("en", "care.digest.title")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-slate-700">{digest}</p>
    </section>
  );
}
