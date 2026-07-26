import { ProviderNotConfiguredError } from "../errors";
import type { OcrClient, OcrResult } from "./types";

/**
 * Tencent Cloud OCR GeneralAccurateOCR.
 * TODO(verify): request/response shape, image size limits, ap-singapore
 * availability — via scripts/spike/ocr.ts.
 */
export class TencentOcrClient implements OcrClient {
  readonly provider = "tencent" as const;

  async extractText(_image: Buffer): Promise<OcrResult> {
    throw new ProviderNotConfiguredError(
      "tencent ocr",
      "TODO(verify): GeneralAccurateOCR shape via scripts/spike/ocr.ts",
    );
  }
}
