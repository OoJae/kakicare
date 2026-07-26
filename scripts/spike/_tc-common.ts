/**
 * Minimal TC3-HMAC-SHA256 signer for Tencent Cloud API spikes (node:crypto
 * only — no SDK dep). Algorithm per Tencent's public signing spec.
 *
 * If a spike fails in a way indistinguishable from bad credentials, install
 * the per-product SDK (tencentcloud-sdk-nodejs-<product>) to disambiguate —
 * see docs/DECISIONS.md #14.
 */
import { createHash, createHmac } from "node:crypto";

function sha256hex(data: string): string {
  return createHash("sha256").update(data, "utf-8").digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf-8").digest();
}

export interface TcRequest {
  service: string; // "asr" | "tts" | "ocr" | ...
  action: string; // e.g. "SentenceRecognition"
  version: string; // e.g. "2019-06-14"
  region: string;
  payload: Record<string, unknown>;
  secretId: string;
  secretKey: string;
}

export async function tcCall(req: TcRequest): Promise<unknown> {
  const host = `${req.service}.tencentcloudapi.com`;
  const body = JSON.stringify(req.payload);
  const timestamp = Math.floor(Date.now() / 1000);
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

  const authorization =
    `TC3-HMAC-SHA256 Credential=${req.secretId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const started = Date.now();
  const res = await fetch(`https://${host}`, {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json; charset=utf-8",
      Host: host,
      "X-TC-Action": req.action,
      "X-TC-Version": req.version,
      "X-TC-Timestamp": String(timestamp),
      "X-TC-Region": req.region,
    },
    body,
  });
  const latencyMs = Date.now() - started;
  const json = (await res.json()) as { Response?: { Error?: { Code: string; Message: string } } };
  console.log(`[${req.service}:${req.action}] HTTP ${res.status} in ${latencyMs}ms`);
  if (json.Response?.Error) {
    throw new Error(`${json.Response.Error.Code}: ${json.Response.Error.Message}`);
  }
  return json;
}

export function requireEnv(...names: string[]): Record<string, string> {
  try {
    process.loadEnvFile(".env");
  } catch {
    /* .env optional */
  }
  const out: Record<string, string> = {};
  const missing: string[] = [];
  for (const name of names) {
    const value = process.env[name];
    if (!value) missing.push(name);
    else out[name] = value;
  }
  if (missing.length > 0) {
    console.error(`Missing env: ${missing.join(", ")} — fill .env first (see .env.example).`);
    process.exit(1);
  }
  return out;
}
