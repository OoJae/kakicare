"use client";

import {
  DoseTakenResponseSchema,
  NextReminderResponseSchema,
  t,
  type Lang,
  type NextReminderResponse,
} from "@kakicare/shared";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getVoicePlayer } from "@/lib/voice";

const POLL_MS = 15_000;
const SNOOZE_MS = 10 * 60_000;

/** Never hijack the check flow (Flow A mid-demo) or the photo flow — allowlist, not blocklist. */
const ALLOWED_PATHS = new Set(["/senior", "/senior/medicine", "/senior/family"]);

type Reminder = NonNullable<NextReminderResponse["reminder"]>;

/**
 * Full-screen dose reminder (guide §1.3 Flow B step 2, "spoken when app
 * open"). Two controls (§7): giant TAKEN ✓ and "Later ah" — the snooze is
 * client-only and deliberately does NOT touch the DB: the senior can silence
 * the tablet, the worker still escalates to family (DECISIONS M6).
 */
export function ReminderOverlay({ lang, caregiverName }: { lang: Lang; caregiverName: string }) {
  const [reminder, setReminder] = useState<Reminder | null>(null);
  const [goodJob, setGoodJob] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false); // P0-2: TAKEN failure must be visible (§7)
  const snoozesRef = useRef(new Map<string, number>());
  const announcedRef = useRef<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch("/api/reminders/next", {
          signal: AbortSignal.timeout(POLL_MS - 1_000),
        });
        const parsed = NextReminderResponseSchema.parse(await res.json());
        if (cancelled || !parsed.db) return; // keep last state
        setReminder(parsed.reminder);
      } catch {
        /* keep last state */
      }
    }
    void poll();
    const timer = setInterval(() => void poll(), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const snoozedUntil = reminder ? (snoozesRef.current.get(reminder.doseId) ?? 0) : 0;
  const visible =
    reminder !== null &&
    !goodJob &&
    ALLOWED_PATHS.has(pathname) &&
    Date.now() >= snoozedUntil;

  // voice the reminder once per dose when it becomes visible
  useEffect(() => {
    if (visible && reminder && announcedRef.current !== reminder.doseId) {
      announcedRef.current = reminder.doseId;
      void getVoicePlayer().playSequence([
        { kind: "phrase", phraseId: "med_reminder" },
        { kind: "tts", text: `${reminder.medName} ${reminder.dose}`, lang: "zh" },
      ]);
    }
    if (!visible) getVoicePlayer().stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reminder?.doseId]);

  if (!visible || !reminder) {
    if (goodJob) {
      return (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-safe/95">
          <p className="text-senior-xl font-bold text-white">
            {t(lang, "senior.reminder.goodJob")}
          </p>
        </div>
      );
    }
    return null;
  }

  async function take() {
    if (!reminder) return;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/doses/${reminder.doseId}/taken`, {
        method: "POST",
        signal: AbortSignal.timeout(8_000),
      });
      const parsed = DoseTakenResponseSchema.parse(await res.json());
      if (parsed.ok) {
        setGoodJob(true);
        setReminder(null);
        setTimeout(() => setGoodJob(false), 2_000);
        router.refresh();
      } else {
        setFailed(true); // overlay stays; same tap retries
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function later() {
    if (!reminder) return;
    snoozesRef.current.set(reminder.doseId, Date.now() + SNOOZE_MS);
    setReminder(null);
  }

  return (
    <div
      data-testid="reminder-overlay"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-warm p-6"
    >
      <p className="text-7xl" aria-hidden>
        💊
      </p>
      <h1 className="text-center text-senior-xl font-bold">
        {t(lang, "senior.reminder.title")}
        <span className="block text-senior-body font-normal text-ink/70">
          {t("en", "senior.reminder.title")}
        </span>
      </h1>
      <p className="text-center text-senior-xl font-bold text-kaki">
        {reminder.medName} {reminder.dose}
      </p>
      {reminder.status === "escalated" ? (
        <p className="text-center text-senior-body text-danger">
          {t(lang, "senior.med.escalated").replace("{name}", caregiverName)}
        </p>
      ) : null}
      {failed ? (
        <p aria-live="polite" className="text-center text-senior-body text-danger">
          {t(lang, "senior.error.retry")}
        </p>
      ) : null}
      <button
        type="button"
        disabled={busy}
        onClick={() => void take()}
        className="min-h-[7.5rem] w-full max-w-md rounded-3xl bg-safe text-senior-xl font-bold text-white active:scale-95 disabled:opacity-40"
      >
        {t(lang, "senior.med.taken")}
      </button>
      <button
        type="button"
        onClick={later}
        className="min-h-touch rounded-2xl px-8 text-senior-body text-ink/60 underline"
      >
        {t(lang, "senior.reminder.later")}
      </button>
    </div>
  );
}
