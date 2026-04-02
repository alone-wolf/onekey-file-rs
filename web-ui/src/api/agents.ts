import type { AgentNode } from "@/types/api";
import { requestJson } from "./http";

export async function listAgents(): Promise<AgentNode[]> {
  return requestJson<AgentNode[]>("/api/agents");
}
