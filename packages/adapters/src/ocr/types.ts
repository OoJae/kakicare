export interface OcrResult {
  lines: string[];
  raw: unknown;
}

export interface OcrClient {
  readonly provider: "mock" | "tencent";
  extractText(image: Buffer): Promise<OcrResult>;
}
