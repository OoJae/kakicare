import { adapterEnv } from "../env";
import { MockRtcTokenProvider } from "./mock";
import { TrtcTokenProvider } from "./trtc";
import type { RtcTokenProvider } from "./types";

export * from "./types";

let instance: RtcTokenProvider | undefined;

export function getRtcTokenProvider(): RtcTokenProvider {
  if (!instance) {
    instance =
      adapterEnv().RTC_PROVIDER === "trtc"
        ? new TrtcTokenProvider()
        : new MockRtcTokenProvider();
  }
  return instance;
}
