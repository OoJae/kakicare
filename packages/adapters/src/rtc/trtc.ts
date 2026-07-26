import { ProviderNotConfiguredError } from "../errors";
import type { RtcToken, RtcTokenProvider } from "./types";

/**
 * TRTC UserSig minting (server-side, HMAC over TRTC_SDK_APP_ID/TRTC_SECRET_KEY).
 * TODO(verify): current UserSig algorithm/library recommendation from the
 * TRTC console when the app is created (Phase 3).
 */
export class TrtcTokenProvider implements RtcTokenProvider {
  readonly provider = "trtc" as const;

  async mintUserSig(
    _userId: string,
    _role: "senior" | "caregiver",
  ): Promise<RtcToken> {
    throw new ProviderNotConfiguredError(
      "trtc",
      "TODO(verify): UserSig algorithm once TRTC app exists (Phase 3)",
    );
  }
}
