export interface RtcToken {
  sdkAppId: number;
  userSig: string;
  /** Epoch seconds. */
  expiry: number;
}

export interface RtcTokenProvider {
  readonly provider: "mock" | "trtc";
  mintUserSig(userId: string, role: "senior" | "caregiver"): Promise<RtcToken>;
}
