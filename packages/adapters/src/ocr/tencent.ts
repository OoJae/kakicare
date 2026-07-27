import { z } from "zod";
import { requireTencentCreds, tcCall, type TencentCreds } from "../tencent/tc3";
import type { OcrClient, OcrResult } from "./types";

/**
 * Tencent Cloud OCR GeneralAccurateOCR (guide §2).
 * TODO(verify) via scripts/spike/ocr.ts once keys exist: TextDetections
 * reading order (may need a Y-coordinate sort for multi-column labels),
 * exact image size limits, ap-singapore availability.
 */

const ResponseSchema = z.object({
  Response: z.object({
    TextDetections: z
      .array(z.object({ DetectedText: z.string() }))
      .optional(),
  }),
});

export class TencentOcrClient implements OcrClient {
  readonly provider = "tencent" as const;
  private readonly creds: TencentCreds;

  constructor() {
    this.creds = requireTencentCreds("tencent ocr");
  }

  async extractText(image: Buffer): Promise<OcrResult> {
    const json = ResponseSchema.parse(
      await tcCall({
        service: "ocr",
        action: "GeneralAccurateOCR",
        version: "2018-11-19",
        region: this.creds.TENCENT_REGION,
        secretId: this.creds.TENCENT_SECRET_ID,
        secretKey: this.creds.TENCENT_SECRET_KEY,
        payload: { ImageBase64: image.toString("base64") },
      }),
    );
    return {
      lines: json.Response.TextDetections?.map((d) => d.DetectedText) ?? [],
      raw: json,
    };
  }
}
