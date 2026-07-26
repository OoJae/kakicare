import type { Alert } from "@kakicare/db";
import { t } from "@kakicare/shared";
import { AlertItem } from "./AlertItem";

export function AlertFeed({ alerts }: { alerts: Alert[] }) {
  const unread = alerts.filter((a) => !a.read).length;
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 text-base font-semibold">
        {t("en", "care.alerts.title")}
        {unread > 0 ? (
          <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
            {unread} new
          </span>
        ) : null}
      </h2>
      {unread === 0 ? (
        <p className="mb-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {t("en", "care.alerts.empty")}
        </p>
      ) : null}
      <ul className="space-y-2">
        {alerts.map((alert) => (
          <AlertItem key={alert.id} alert={alert} />
        ))}
      </ul>
    </section>
  );
}
