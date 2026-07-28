import { tagCheckinMood } from "@kakicare/agents";
import { CheckinRequestSchema, t, type CheckinResponse } from "@kakicare/shared";
import { NextResponse } from "next/server";
import { persistCheckin } from "@/server/checkin-actions";
import { getDemoPersona } from "@/server/demo-persona";

export const dynamic = "force-dynamic";

/** Flow C reply (guide §1.3): transcript → mood tag → persist → warm thanks. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = CheckinRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }
  const { transcript } = parsed.data;

  const persona = await getDemoPersona();
  const lang = persona?.senior.preferredLang ?? "zh";
  const mood = await tagCheckinMood(transcript);

  let persisted = false;
  let moodAlertSent = false;
  if (persona) {
    ({ persisted, moodAlertSent } = await persistCheckin({
      seniorId: persona.senior.id,
      caregiverId: persona.caregiver.id,
      seniorName: persona.senior.name,
      transcript,
      moodTag: mood.moodTag,
    }));
  }

  const res: CheckinResponse = {
    ok: true,
    persisted,
    moodTag: mood.moodTag,
    replyText: t(lang, `senior.checkin.reply.${mood.moodTag}`),
    replyLang: lang,
    phraseId: "good_job",
    moodAlertSent,
  };
  return NextResponse.json(res);
}
