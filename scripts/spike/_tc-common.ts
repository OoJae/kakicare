/**
 * The TC3 signer now lives in @kakicare/adapters (src/tencent/tc3.ts) — this
 * shim re-exports it so spikes and prod code can never drift.
 */
export { tcCall, buildTc3Request, TencentApiError } from "@kakicare/adapters";
export type { TcRequest } from "@kakicare/adapters";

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
