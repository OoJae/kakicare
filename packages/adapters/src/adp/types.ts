import type { AgentEvent, AgentResult, OrchestratorContext } from "@kakicare/shared";

/**
 * The orchestration entry point, dual-track (guide §8):
 * 'code' = local TS orchestration in @kakicare/agents (always works);
 * 'adp'  = Tencent ADP agent app via API (the checkbox + genuine value).
 * Both must pass the same eval harness.
 *
 * The 'code' implementation lives in @kakicare/agents (not here) to keep the
 * package dependency graph acyclic: agents → adapters, never back.
 */
export interface AgentPlatform {
  readonly platform: "code" | "adp";
  /** ctx = server-derived trusted context (DECISIONS O1); ADP maps it to session variables. */
  runOrchestrator(input: AgentEvent, ctx?: OrchestratorContext): Promise<AgentResult>;
}
