import type {
  AcceptedTaskResponse,
  AgentNode,
  CopyVirtualPathsRequest,
  ManagedRoot,
} from "@/types/api";
import { jsonRequestOptions, requestJson } from "./http";

export async function listResourceAgents(): Promise<AgentNode[]> {
  return requestJson<AgentNode[]>("/api/v1/agents");
}

export async function listManagedRoots(): Promise<ManagedRoot[]> {
  return requestJson<ManagedRoot[]>("/api/v1/roots");
}

export async function getManagedRoot(rootId: string): Promise<ManagedRoot> {
  return requestJson<ManagedRoot>(`/api/v1/roots/${encodeURIComponent(rootId)}`);
}

export async function copyVirtualPaths(
  body: CopyVirtualPathsRequest,
): Promise<AcceptedTaskResponse> {
  return requestJson<AcceptedTaskResponse>(
    "/api/v1/fs/copy",
    jsonRequestOptions(body, { method: "POST" }),
  );
}
