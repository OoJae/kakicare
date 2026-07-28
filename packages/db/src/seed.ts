import { prisma } from "./client";
import type { DoseStatus, MoodTag } from "@prisma/client";

/**
 * Deterministic demo seed (guide §5.2). Everything is generated relative to
 * the SEED_NOW anchor (ISO, else now) so data is always "alive today" at demo
 * time; tests pin SEED_NOW for full determinism. Zero randomness — fixed
 * pattern tables only.
 *
 * The hero message (m01) is deliberately NEVER pre-seeded — it stays fresh
 * for the live on-stage run.
 */

// day -2 is deliberately `low` (DECISIONS O8): history ends […, low, low,
// cheerful] — never 3 consecutive lows SEEDED, but one live tired reply on
// demo day makes [low, low, low] → the gentle note lands on cue.
const CHECKIN_MOODS: readonly MoodTag[] = [
  "cheerful", // day -6
  "cheerful",
  "ok",
  "cheerful",
  "low", // day -2
  "low", // day -1
  "cheerful", // day 0
];

// NOTE: transcripts are hand-authored history, deliberately NOT regenerated
// through the mock mood rules — do not "fix" one to match the other.
const CHECKIN_TRANSCRIPTS: readonly string[] = [
  "早上好 Kaki! Today going to kopitiam with old friend.",
  "Good morning ah. Slept well, ate my kaya toast already.",
  "Okay lah, normal day. Watching Channel 8 later.",
  "今天很好! Mei Ling called me yesterday night.",
  "Haiz, so hot today. Never go out, nobody call.",
  "Haiz, today a bit boring. Nobody come visit.",
  "Wah today weather very good! Going for morning walk.",
];

function anchorTime(): Date {
  const raw = process.env.SEED_NOW;
  if (raw) {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`SEED_NOW is not a valid ISO datetime: ${raw}`);
    }
    return parsed;
  }
  return new Date();
}

/** Local date of `anchor` + dayOffset, at HH:MM. */
function at(anchor: Date, dayOffset: number, hhmm: string): Date {
  const [hRaw, mRaw] = hhmm.split(":");
  const d = new Date(anchor);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(Number(hRaw), Number(mRaw), 0, 0);
  return d;
}

export async function seed(): Promise<void> {
  const anchor = anchorTime();

  // Truncate children-first (idempotent reseeding)
  await prisma.$transaction([
    prisma.doseLog.deleteMany(),
    prisma.alert.deleteMany(),
    prisma.scamCheck.deleteMany(),
    prisma.checkIn.deleteMany(),
    prisma.blocklistEntry.deleteMany(),
    prisma.medication.deleteMany(),
    prisma.caregiver.deleteMany(),
    prisma.senior.deleteMany(),
  ]);

  // ── Personas ────────────────────────────────────────────────────────
  const ahGong = await prisma.senior.create({
    data: {
      name: "Tan Ah Gong",
      preferredLang: "zh",
      dialectVoiceEnabled: true,
      phone: "+65 9111 0001",
    },
  });
  const meiLing = await prisma.caregiver.create({
    data: {
      name: "Mei Ling",
      relation: "granddaughter",
      phone: "+65 9111 0002",
      seniorId: ahGong.id,
    },
  });

  // ── Medications (guide §5.2) ────────────────────────────────────────
  const amlodipine = await prisma.medication.create({
    data: { seniorId: ahGong.id, name: "Amlodipine", dose: "5mg", times: ["08:00"], critical: true },
  });
  const metformin = await prisma.medication.create({
    data: { seniorId: ahGong.id, name: "Metformin", dose: "500mg", times: ["08:00", "20:00"], critical: true },
  });
  const simvastatin = await prisma.medication.create({
    data: { seniorId: ahGong.id, name: "Simvastatin", dose: "20mg", times: ["21:00"], critical: false },
  });
  const meds = [amlodipine, metformin, simvastatin];

  // ── 7-day dose history + today's pending + tomorrow morning ────────
  // Fixed exceptions: day -4 metformin 20:00 escalated; day -2 simvastatin missed.
  const doseRows: {
    medicationId: string;
    scheduledAt: Date;
    status: DoseStatus;
    confirmedAt: Date | null;
  }[] = [];
  let confirmOffsetIdx = 0;
  const CONFIRM_OFFSETS_MIN = [4, 7, 5, 11, 6, 9, 8]; // fixed, cycled — no randomness

  for (let dayOffset = -6; dayOffset <= 0; dayOffset++) {
    for (const med of meds) {
      for (const time of med.times) {
        const scheduledAt = at(anchor, dayOffset, time);
        let status: DoseStatus;
        if (dayOffset === -4 && med.id === metformin.id && time === "20:00") {
          status = "escalated";
        } else if (dayOffset === -2 && med.id === simvastatin.id) {
          status = "missed";
        } else if (scheduledAt <= anchor) {
          status = "taken";
        } else {
          status = "pending";
        }
        const confirmedAt =
          status === "taken"
            ? new Date(
                scheduledAt.getTime() +
                  CONFIRM_OFFSETS_MIN[confirmOffsetIdx++ % CONFIRM_OFFSETS_MIN.length]! * 60_000,
              )
            : null;
        doseRows.push({ medicationId: med.id, scheduledAt, status, confirmedAt });
      }
    }
  }
  // Tomorrow-morning pendings so the "next dose" card never empties late at night
  for (const med of meds) {
    for (const time of med.times) {
      doseRows.push({
        medicationId: med.id,
        scheduledAt: at(anchor, 1, time),
        status: "pending",
        confirmedAt: null,
      });
    }
  }
  await prisma.doseLog.createMany({ data: doseRows });

  // ── 7 daily check-ins at 09:00 (skip if still in the future today) ──
  const checkinRows = [];
  for (let dayOffset = -6; dayOffset <= 0; dayOffset++) {
    const createdAt = at(anchor, dayOffset, "09:00");
    if (createdAt > anchor) continue;
    const idx = dayOffset + 6;
    checkinRows.push({
      seniorId: ahGong.id,
      transcript: CHECKIN_TRANSCRIPTS[idx]!,
      moodTag: CHECKIN_MOODS[idx]!,
      createdAt,
    });
  }
  await prisma.checkIn.createMany({ data: checkinRows });

  // ── Historical scam activity (m02 day -5, m05 day -1; hero m01 NEVER seeded) ──
  const historicalScams = [
    {
      when: at(anchor, -5, "10:30"),
      sender: "DBS-Alert",
      rawText:
        "DBS NOTICE: Your account is suspended due to unusual activity. Verify within 24 hrs at http://dbs-secure-sg.com/verify or funds will be frozen. Enter your OTP to restore access.",
      category: "bank_impersonation_phishing",
      reasons: [
        "Real banks never send links asking you to 'verify' your account or enter your OTP.",
        "The link does not go to the bank's real website — it is a fake copy to steal your login.",
      ],
      alertTitle: "Scam SMS blocked — fake DBS alert",
    },
    {
      when: at(anchor, -1, "16:00"),
      sender: "SingP0st",
      rawText:
        "SingPost: Your parcel SG40921 is on hold, unpaid customs fee $1.99. Pay at http://sgpost-track.top/pay to avoid return. Update your card details to release delivery.",
      category: "parcel_delivery_phishing",
      reasons: [
        "SingPost does not collect 'customs fees' through SMS links.",
        "The small fee is bait — the fake payment page steals your card details.",
      ],
      alertTitle: "Scam SMS blocked — fake parcel fee",
    },
  ];

  for (const s of historicalScams) {
    await prisma.scamCheck.create({
      data: {
        seniorId: ahGong.id,
        rawText: s.rawText,
        sourceChannel: "sms",
        verdict: "HIGH",
        category: s.category,
        reasons: s.reasons,
        actionsTaken: [
          { type: "blocklist_add", payload: { senderPattern: s.sender } },
          { type: "alert_caregiver", payload: { severity: "urgent" } },
        ],
        createdAt: s.when,
      },
    });
    await prisma.blocklistEntry.create({
      data: {
        seniorId: ahGong.id,
        senderPattern: s.sender,
        reason: s.category,
        createdAt: s.when,
      },
    });
    await prisma.alert.create({
      data: {
        seniorId: ahGong.id,
        caregiverId: meiLing.id,
        type: "scam",
        severity: "urgent",
        title: s.alertTitle,
        body: `KakiCare blocked a ${s.category.replaceAll("_", " ")} message and told Ah Gong not to worry. No action needed from you.`,
        read: true, // zero unread at start — the on-stage buzz is the FIRST unread
        createdAt: s.when,
      },
    });
  }

  // Historical missed-dose escalation alert (from day -4 metformin)
  await prisma.alert.create({
    data: {
      seniorId: ahGong.id,
      caregiverId: meiLing.id,
      type: "missed_dose",
      severity: "urgent",
      title: "Metformin evening dose missed",
      body: "Ah Gong did not confirm his 8pm Metformin. He took it after your call — all okay now.",
      read: true,
      createdAt: at(anchor, -4, "20:45"),
    },
  });

  const counts = {
    doseLogs: doseRows.length,
    checkIns: checkinRows.length,
    scamChecks: historicalScams.length,
    alerts: historicalScams.length + 1,
  };
  console.log(
    `[seed] anchor=${anchor.toISOString()} senior=${ahGong.name} caregiver=${meiLing.name}`,
    counts,
  );
}

// Run directly: pnpm --filter @kakicare/db seed
const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  seed()
    .then(() => prisma.$disconnect())
    .catch(async (err) => {
      console.error(err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
