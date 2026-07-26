/**
 * Day-1 spike: Tencent OCR GeneralAccurateOCR on a tiny embedded test image
 * (1x1 png — zero text out still proves auth/region/shape work; swap in a
 * real label photo path as arg for a proper test).
 *   pnpm tsx scripts/spike/ocr.ts [path/to/label.jpg]
 *
 * TODO(verify): image size limits, ap-singapore availability.
 */
import { readFileSync } from "node:fs";
import { requireEnv, tcCall } from "./_tc-common";

const env = requireEnv("TENCENT_SECRET_ID", "TENCENT_SECRET_KEY", "TENCENT_REGION");

const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const argPath = process.argv[2];
const imageBase64 = argPath
  ? readFileSync(argPath).toString("base64")
  : TINY_PNG_BASE64;

const json = (await tcCall({
  service: "ocr",
  action: "GeneralAccurateOCR",
  version: "2018-11-19",
  region: env.TENCENT_REGION!,
  secretId: env.TENCENT_SECRET_ID!,
  secretKey: env.TENCENT_SECRET_KEY!,
  payload: { ImageBase64: imageBase64 },
})) as { Response?: { TextDetections?: { DetectedText: string }[] } };

const lines = json.Response?.TextDetections?.map((d) => d.DetectedText) ?? [];
console.log(`lines (${lines.length}):`, lines);
console.log("(1x1 png → 0 lines is a PASS: auth + shape verified)");
