import { computed, reactive, readonly, toRefs } from "vue";
import { listAgents as listLegacyAgents } from "@/api/agents";
import { listManagedRoots, listResourceAgents } from "@/api/resources";
import { buildManagedRootsFromAgents } from "@/lib/resource-mappers";
import { buildVirtualPath, parseVirtualPath } from "@/lib/virtual-path";
import type { AgentNode, ManagedRoot } from "@/types/api";
import type { VirtualPathLocation } from "@/types/resources";
import { useUiStore } from "./ui";

const state = reactive({
  agents: [] as AgentNode[],
  managedRoots: [] as ManagedRoot[],
  focusedAgentId: "",
  loading: false,
  error: "",
});

const ui = useUiStore();

function sortAgents(items: AgentNode[]): AgentNode[] {
  return [...items].sort((left, right) => left.agent_id.localeCompare(right.agent_id));
}

function sortRoots(items: ManagedRoot[]): ManagedRoot[] {
  return [...items].sort(
    (left, right) =>
      left.agent_id.localeCompare(right.agent_id) || left.alias.localeCompare(right.alias),
  );
}

function getAgentById(agentId: string): AgentNode | null {
  return state.agents.find((agent) => agent.agent_id === agentId) ?? null;
}

function getRootById(rootId: string): ManagedRoot | null {
  return state.managedRoots.find((root) => root.root_id === rootId) ?? null;
}

function getRootByAlias(agentId: string, rootAlias: string): ManagedRoot | null {
  return (
    state.managedRoots.find((root) => root.agent_id === agentId && root.alias === rootAlias) ??
    null
  );
}

function getRootsByAgentId(agentId: string): ManagedRoot[] {
  return state.managedRoots.filter((root) => root.agent_id === agentId && root.visible !== false);
}

function getDefaultRoot(agentId: string): ManagedRoot | null {
  return getRootsByAgentId(agentId)[0] ?? null;
}

function setFocusedAgent(agentId: string): void {
  state.focusedAgentId = agentId;
}

function buildLocation(root: ManagedRoot, relativePath = ""): VirtualPathLocation {
  const cleanedRelativePath = relativePath
    .replace(/\\/g, "/")
    .split("/")
    .filter(Boolean)
    .join("/");
  const virtualPath = buildVirtualPath(root.agent_id, root.alias, cleanedRelativePath);
  const realPath = cleanedRelativePath
    ? `${root.real_path.replace(/\/$/, "")}/${cleanedRelativePath}`
    : root.real_path;
  return {
    agent_id: root.agent_id,
    root_id: root.root_id,
    root_alias: root.alias,
    root_display_name: root.display_name,
    real_path: realPath,
    relative_path: cleanedRelativePath,
    virtual_path: virtualPath,
    readonly: root.readonly,
    capabilities: [...root.capabilities],
  };
}

function resolveVirtualPath(virtualPath: string): VirtualPathLocation | null {
  const parsed = parseVirtualPath(virtualPath);
  if (!parsed) {
    return null;
  }

  const root =
    state.managedRoots.find(
      (item) => item.agent_id === parsed.agentId && item.alias === parsed.rootAlias,
    ) ?? null;
  if (!root) {
    return null;
  }

  return buildLocation(root, parsed.relativePath);
}

function realPathToVirtualPath(agentId: string, realPath: string): string | null {
  const normalized = String(realPath || "").trim().replace(/\\/g, "/");
  const candidates = getRootsByAgentId(agentId)
    .slice()
    .sort((left, right) => right.real_path.length - left.real_path.length);

  for (const root of candidates) {
    if (normalized === root.real_path) {
      return root.virtual_path_prefix;
    }
    if (normalized.startsWith(`${root.real_path}/`)) {
      return buildVirtualPath(agentId, root.alias, normalized.slice(root.real_path.length + 1));
    }
  }

  return null;
}

async function loadResources(): Promise<void> {
  state.loading = true;
  state.error = "";
  try {
    const [agents, roots] = await Promise.all([listResourceAgents(), listManagedRoots()]);
    state.agents = sortAgents(agents);
    state.managedRoots = sortRoots(roots);
  } catch (error) {
    try {
      const agents = await listLegacyAgents();
      state.agents = sortAgents(agents);
      state.managedRoots = buildManagedRootsFromAgents(agents);
    } catch (innerError) {
      state.error =
        innerError instanceof Error ? innerError.message : "Failed to load resource directory";
      ui.pushToast(state.error, "error", 3600);
      throw innerError;
    }
  } finally {
    state.loading = false;
  }

  if (!state.focusedAgentId || !state.agents.some((agent) => agent.agent_id === state.focusedAgentId)) {
    state.focusedAgentId = state.agents[0]?.agent_id ?? "";
  }
}

function applyAgentUpdate(agent: AgentNode): void {
  const nextAgents = sortAgents(
    state.agents.some((item) => item.agent_id === agent.agent_id)
      ? state.agents.map((item) => (item.agent_id === agent.agent_id ? agent : item))
      : [...state.agents, agent],
  );
  state.agents = nextAgents;

  const nextRoots = sortRoots([
    ...state.managedRoots.filter((root) => root.agent_id !== agent.agent_id),
    ...buildManagedRootsFromAgents([agent]),
  ]);
  state.managedRoots = nextRoots;
}

export function useResourcesStore() {
  return {
    state: readonly(state),
    ...toRefs(state),
    visibleAgents: computed(() => state.agents),
    focusedAgent: computed(() => getAgentById(state.focusedAgentId)),
    rootMap: computed(() =>
      Object.fromEntries(state.managedRoots.map((root) => [root.root_id, root])),
    ),
    agentStatusMap: computed(() =>
      Object.fromEntries(state.agents.map((agent) => [agent.agent_id, agent.status])),
    ),
    loadResources,
    getAgentById,
    getRootById,
    getRootByAlias,
    getRootsByAgentId,
    getDefaultRoot,
    setFocusedAgent,
    resolveVirtualPath,
    realPathToVirtualPath,
    buildLocation,
    applyAgentUpdate,
  };
}
