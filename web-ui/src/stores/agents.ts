import { computed, reactive, readonly, toRefs } from "vue";
import type { AgentNode, FileEntry } from "@/types/api";
import { listAgents as listAgentsRequest } from "@/api/agents";
import { useUiStore } from "./ui";

interface AgentViewState {
  currentPath: string;
  directoryCache: Map<string, FileEntry[]>;
  directoryExpanded: Set<string>;
}

const state = reactive({
  agents: [] as AgentNode[],
  selectedAgentId: "",
  loading: false,
  error: "",
  agentViewCache: {} as Record<string, AgentViewState>,
});
const ui = useUiStore();

function getAgentById(agentId: string): AgentNode | null {
  return state.agents.find((agent) => agent.agent_id === agentId) ?? null;
}

function getOrCreateView(agentId: string): AgentViewState {
  if (!state.agentViewCache[agentId]) {
    state.agentViewCache[agentId] = {
      currentPath: "",
      directoryCache: new Map<string, FileEntry[]>(),
      directoryExpanded: new Set<string>(),
    };
  }

  return state.agentViewCache[agentId];
}

function rememberPath(agentId: string, path: string): void {
  getOrCreateView(agentId).currentPath = path;
}

function getRememberedPath(agentId: string): string {
  return getOrCreateView(agentId).currentPath;
}

function setSelectedAgent(agentId: string): void {
  state.selectedAgentId = agentId;
}

async function loadAgents(): Promise<AgentNode[]> {
  state.loading = true;
  state.error = "";

  try {
    const agents = await listAgentsRequest();
    agents.sort((left, right) => left.agent_id.localeCompare(right.agent_id));
    state.agents = agents;

    if (!agents.some((agent) => agent.agent_id === state.selectedAgentId)) {
      state.selectedAgentId = agents[0]?.agent_id ?? "";
    }

    return agents;
  } catch (error) {
    state.error = error instanceof Error ? error.message : "Failed to load agents";
    ui.pushToast(state.error, "error", 3600);
    throw error;
  } finally {
    state.loading = false;
  }
}

function applyAgentUpdate(agent: AgentNode): void {
  const index = state.agents.findIndex((item) => item.agent_id === agent.agent_id);
  if (index >= 0) {
    state.agents[index] = agent;
    return;
  }

  state.agents.push(agent);
  state.agents.sort((left, right) => left.agent_id.localeCompare(right.agent_id));
}

export function useAgentsStore() {
  return {
    state: readonly(state),
    ...toRefs(state),
    selectedAgent: computed(() => getAgentById(state.selectedAgentId)),
    onlineAgentCount: computed(
      () => state.agents.filter((agent) => agent.status === "online").length,
    ),
    getAgentById,
    getOrCreateView,
    getRememberedPath,
    rememberPath,
    setSelectedAgent,
    loadAgents,
    applyAgentUpdate,
  };
}
