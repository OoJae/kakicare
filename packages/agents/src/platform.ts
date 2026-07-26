import {
  AdpAgentPlatform,
  adapterEnv,
  type AgentPlatform,
} from "@kakicare/adapters";
import { CodeAgentPlatform } from "./orchestrator";

let instance: AgentPlatform | undefined;

/**
 * Factory lives here (not in adapters) so the package graph stays acyclic:
 * agents → adapters, never back.
 */
export function getAgentPlatform(): AgentPlatform {
  if (!instance) {
    instance =
      adapterEnv().AGENT_PLATFORM === "adp"
        ? new AdpAgentPlatform()
        : new CodeAgentPlatform();
  }
  return instance;
}
