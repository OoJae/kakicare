import type { RtcToken, RtcTokenProvider } from "./types";

const ONE_DAY_S = 86_400;

export class MockRtcTokenProvider implements RtcTokenProvider {
  readonly provider = "mock" as const;

  async mintUserSig(
    userId: string,
    role: "senior" | "caregiver",
  ): Promise<RtcToken> {
    return {
      sdkAppId: 0,
      userSig: `mock-sig-${userId}-${role}`,
      expiry: Math.floor(Date.now() / 1000) + ONE_DAY_S,
    };
  }
}
