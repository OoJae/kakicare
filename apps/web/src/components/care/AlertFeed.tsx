"use client";

import { AlertsResponseSchema, t, type AlertDTO } from "@kakicare/shared";
import { useEffect, useState } from "react";
import { AlertItem } from "./AlertItem";

const POLL_MS = 2_000;

/**
 * Live alert feed — 2s polling (guide §2: simple > clever; worst-case
 * appearance ≈ poll interval + query, comfortably under the 5s SLO).
 * Payloads with db:false are ignored: keep last good data, never blank
 * the feed mid-demo.
 */
export function AlertFeed({
  initialAlerts,
  initialUnread,
}: {
  initialAlerts: AlertDTO[];
  initialUnread: number;
}) {
  const [alerts, setAlerts] = useState(initialAlerts);
  const [unread, setUnread] = useState(initialUnread);

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/alerts", {
          signal: AbortSignal.timeout(POLL_MS - 200),
        });
        const parsed = AlertsResponseSchema.parse(await res.json());
        if (!parsed.db) return; // keep last good
        setAlerts(parsed.alerts);
        setUnread(parsed.unread);
      } catch {
        // transient poll failure — keep last good
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, []);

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
