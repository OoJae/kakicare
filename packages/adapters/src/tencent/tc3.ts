import { createHash, createHmac } from "node:crypto";
import { z } from "zod";
import { ProviderNotConfiguredError } from "../errors";

/**
 * TC3-HMAC-SHA256 signer for Tencent Cloud APIs (node:crypto only — no SDK).
 * Promoted from scripts/spike/_tc-common.ts; the spike file re-exports from
 * here so prod and spikes can never drift.
 *
 * If a call fails in a way indistinguishable from bad credentials, install
 * the per-product SDK temporarily to disambiguate (DECISIONS #14).
 */

export class TencentApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly requestId?: string,
  ) {
    super(`${code}: ${message}`);
    this.name = "TencentApiError";
  }
}

export const TencentCredsSchema = z.object({
  TENCENT_SECRET_ID: z.string().min(1),
  TENCENT_SECRET_KEY: z.string().min(1),
  TENCENT_REGION: z.string().min(1).default("ap-singapore"),
});
export type TencentCreds = z.infer<typeof TencentCredsSchema>;

/** Parse creds from env or throw ProviderNotConfiguredError (call in real-client constructors). */
export function requireTencentCreds(provider: string): TencentCreds {
  const parsed = TencentCredsSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new ProviderNotConfiguredError(
      provider,
      "TENCENT_SECRET_ID / TENCENT_SECRET_KEY missing from env",
    );
  }
  return parsed.data;
}

export interface TcRequest {
  service: string; // "asr" | "tts" | "ocr" | ...
  action: string;
  version: string;
  region: string;
  payload: Record<string, unknown>;
  secretId: string;
  secretKey: string;
}

function sha256hex(data: string): string {
  return createHash("sha256").update(data, "utf-8").digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf-8").digest();
}

/** Pure request builder — unit-testable with a pinned timestamp. */
export function buildTc3Request(
  req: TcRequest,
  timestamp: number,
): { url: string; headers: Record<string, string>; body: string } {
  const host = `${req.service}.tencentcloudapi.com`;
  const body = JSON.stringify(req.payload);
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);

  const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\n`;
  const signedHeaders = "content-type;host";
  const canonicalRequest = [
    "POST",
    "/",
    "",
    canonicalHeaders,
    signedHeaders,
    sha256hex(body),
  ].join("\n");

  const credentialScope = `${date}/${req.service}/tc3_request`;
  const stringToSign = [
    "TC3-HMAC-SHA256",
    String(timestamp),
    credentialScope,
    sha256hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`TC3${req.secretKey}`, date);
  const kService = hmac(kDate, req.service);
  const kSigning = hmac(kService, "tc3_request");
  const signature = createHmac("sha256", kSigning)
    .update(stringToSign, "utf-8")
    .digest("hex");

  return {
    url: `https://${host}`,
    headers: {
      Authorization:
        `TC3-HMAC-SHA256 Credential=${req.secretId}/${credentialScope}, ` +
        `SignedHeaders=${signedHeaders}, Signature=${signature}`,
      "Content-Type": "application/json; charset=utf-8",
      Host: host,
      "X-TC-Action": req.action,
      "X-TC-Version": req.version,
      "X-TC-Timestamp": String(timestamp),
      "X-TC-Region": req.region,
    },
    body,
  };
}

export async function tcCall(req: TcRequest): Promise<unknown> {
  const timestamp = Math.floor(Date.now() / 1000);
  const { url, headers, body } = buildTc3Request(req, timestamp);
  const started = Date.now();
  const res = await fetch(url, { method: "POST", headers, body });
  const latencyMs = Date.now() - started;
  const json = (await res.json()) as {
    Response?: { Error?: { Code: string; Message: string }; RequestId?: string };
  };
  console.log(`[${req.service}:${req.action}] HTTP ${res.status} in ${latencyMs}ms`);
  if (json.Response?.Error) {
    throw new TencentApiError(
      json.Response.Error.Code,
      json.Response.Error.Message,
      json.Response.RequestId,
    );
  }
  return json;
}
