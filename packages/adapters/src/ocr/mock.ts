import { fnv1a } from "../hash";
import type { OcrClient, OcrResult } from "./types";

/**
 * Canned label/screenshot line sets. Index 0 (amlodipine label) is the
 * default for trivial buffers so the HealthKaki dev path works out of the box.
 */
export const MOCK_OCR_SETS: readonly string[][] = [
  [
    "TAN AH GONG",
    "AMLODIPINE TAB 5MG",
    "TAKE ONE TABLET EVERY MORNING",
    "QTY 30",
    "ANG MO KIO POLYCLINIC",
  ],
  [
    "TAN AH GONG",
    "METFORMIN TAB 500MG",
    "TAKE ONE TABLET TWICE DAILY, MORNING AND NIGHT",
    "QTY 60",
    "ANG MO KIO POLYCLINIC",
  ],
  [
    "[SPF] Singapore Police Force: Your NRIC has been used for",
    "money laundering. To avoid arrest, call our officer at",
    "+65 8123 4567 NOW and transfer your savings to a safety",
    "account for checking. Do not tell anyone. Ref: SPF-2026-08814",
  ],
];

const DEFAULT_THRESHOLD_BYTES = 16;

export class MockOcrClient implements OcrClient {
  readonly provider = "mock" as const;

  async extractText(image: Buffer): Promise<OcrResult> {
    const index =
      image.length < DEFAULT_THRESHOLD_BYTES
        ? 0
        : fnv1a(image) % MOCK_OCR_SETS.length;
    const lines = MOCK_OCR_SETS[index] ?? MOCK_OCR_SETS[0]!;
    return { lines: [...lines], raw: { provider: "mock", index } };
  }
}
