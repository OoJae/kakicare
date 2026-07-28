import { describeProviders } from "@kakicare/adapters";

/**
 * Visible whenever ANY provider is mock — regardless of NODE_ENV ("never let
 * a mock masquerade as real" beats "dev-only"). On demo day all providers are
 * real and this renders nothing.
 */
export function MockBadge() {
  const mocks = describeProviders().filter((s) => s.isMock);
  if (mocks.length === 0) return null;
  return (
    <div
      data-a11y-exempt
      className="fixed bottom-2 left-2 z-50 rounded-md bg-amber-400 px-2 py-1 font-mono text-xs font-semibold text-amber-950 shadow"
      title="These providers return canned data — flip env switches when Tencent keys exist"
    >
      MOCK: {mocks.map((s) => s.service).join(" · ")}
    </div>
  );
}
