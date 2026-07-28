import type { AgentEvent, AgentResult, OrchestratorContext } from "@kakicare/shared";
import { ProviderNotConfiguredError } from "../errors";
import type { AgentPlatform } from "./types";

/**
 * Tencent ADP agent app ("KakiCare Orchestrator") called via API.
 * TODO(verify): ADP API surface under hackathon credits (ADP_APP_ID/ADP_API_KEY),
 * KB upload path via scripts/kb-export-adp.ts (Phase 3).
 */
export class AdpAgentPlatform implements AgentPlatform {
  readonly platform = "adp" as const;

  async runOrchestrator(
    _input: AgentEvent,
    _ctx?: OrchestratorContext,
  ): Promise<AgentResult> {
    throw new ProviderNotConfiguredError(
      "adp",
      "TODO(verify): ADP agent-app API once hackathon ADP access is confirmed (Phase 3)",
    );
  }
}
