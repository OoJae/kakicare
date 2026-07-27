import { prisma } from "@kakicare/db";
import {
  extractSenderPattern,
  type AgentResult,
  type ExecutedAction,
  type ScamCategory,
  type SourceChannel,
  type Verdict,
} from "@kakicare/shared";

/**
 * Action executor: maps the orchestrator's proposed AgentAction[] to DB
 * writes. Each write is individually try/caught — the chain never aborts and
 * the ScamCheck row (written last) records what ACTUALLY happened, statuses
 * included (principle 3: never fake success).
 *
 * Privacy (guide §12 / DECISIONS #12): no message content in Alert.body —
 * category + extracted sender pattern only.
 */

const CATEGORY_LABELS: Record<ScamCategory, string> = {
  government_official_impersonation: "police / government impersonation",
  bank_impersonation_phishing: "fake bank alert",
  investment: "investment scam",
  fake_friend_call: "fake friend",
  ecommerce: "online shopping scam",
  job_scam: "fake job offer",
  tech_support: "fake tech support",
  loan: "loan scam",
  lottery_inheritance: "fake prize",
  romance: "romance scam",
  parcel_delivery_phishing: "fake parcel fee",
  fake_buyer_paynow_overpay: "fake buyer overpay",
  legitimate: "legitimate message",
  unknown: "suspicious message",
};

export function composeScamAlert(
  seniorName: string,
  verdict: Verdict,
  senderPattern: string | null,
): { title: string; body: string } {
  const label = CATEGORY_LABELS[verdict.category];
  const title = `Scam blocked — ${label}`;
  const body = senderPattern
    ? `${seniorName} asked Kaki to check a message. It was a ${label} scam. Kaki blocked the sender (${senderPattern}) and reassured him — no money was sent, nothing was clicked. No action needed from you.`
    : `${seniorName} asked Kaki to check a message. It was a ${label} scam. Kaki warned him strongly and told him not to reply or click. No sender number was found to block, so do glance at his messages when you next visit.`;
  return { title, body };
}

export async function executeScamActions(input: {
  seniorId: string;
  caregiverId: string;
  seniorName: string;
  rawText: string;
  channel: SourceChannel;
  result: AgentResult;
}): Promise<{ checkId: string | null; executed: ExecutedAction[] }> {
  const { seniorId, caregiverId, seniorName, rawText, channel, result } = input;
  const verdict = result.verdict;
  const executed: ExecutedAction[] = [];
  if (!verdict) return { checkId: null, executed };

  const senderPattern = extractSenderPattern(rawText);

  for (const action of result.actions) {
    switch (action.type) {
      case "blocklist_add": {
        if (!senderPattern) {
          executed.push({
            type: "blocklist_add",
            status: "skipped",
            detail: "no sender pattern found in pasted text",
          });
          break;
        }
        try {
          // upsert: re-checking the same SMS must never 500 on the unique constraint
          await prisma.blocklistEntry.upsert({
            where: { seniorId_senderPattern: { seniorId, senderPattern } },
            update: {},
            create: { seniorId, senderPattern, reason: verdict.category },
          });
          executed.push({ type: "blocklist_add", status: "done", detail: senderPattern });
        } catch {
          executed.push({ type: "blocklist_add", status: "failed" });
        }
        break;
      }
      case "alert_caregiver": {
        try {
          const { title, body } = composeScamAlert(seniorName, verdict, senderPattern);
          await prisma.alert.create({
            data: {
              seniorId,
              caregiverId,
              type: "scam",
              severity: "urgent",
              title,
              body,
              read: false,
            },
          });
          executed.push({ type: "alert_caregiver", status: "done" });
        } catch {
          executed.push({ type: "alert_caregiver", status: "failed" });
        }
        break;
      }
      case "log_scam_check":
        // handled below as the final honest snapshot
        break;
      default:
        executed.push({ type: action.type, status: "skipped", detail: "not implemented in Phase 1" });
    }
  }

  // ScamCheck written LAST so actionsTaken records the executed statuses.
  let checkId: string | null = null;
  try {
    const check = await prisma.scamCheck.create({
      data: {
        seniorId,
        rawText,
        sourceChannel: channel,
        verdict: verdict.risk,
        category: verdict.category,
        reasons: verdict.reasons,
        actionsTaken: [
          ...executed,
          { type: "log_scam_check", status: "done" },
        ] as object[],
      },
    });
    checkId = check.id;
    executed.push({ type: "log_scam_check", status: "done" });
  } catch {
    executed.push({ type: "log_scam_check", status: "failed" });
  }

  return { checkId, executed };
}
