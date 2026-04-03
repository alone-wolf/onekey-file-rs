import { computed, reactive, readonly, toRefs } from "vue";
import { compareApiDateValues } from "@/lib/datetime";
import type { FileEntry } from "@/types/api";
import { listFiles } from "@/api/files";
import { useAgentsStore } from "./agents";

type SortKey = "name" | "file_type" | "size" | "modified_at";
type SortDirection = "asc" | "desc";

const agents = useAgentsStore();

const state = reactive({
  currentPath: "",
  parentPath: "" as string | null,
  entries: [] as FileEntry[],
  directoryCache: new Map<string, FileEntry[]>(),
  directoryExpanded: new Set<string>(),
  treeViewStatus: "",
  filterQuery: "",
  showHidden: false,
  selectedPaths: [] as string[],
  selectionAnchorPath: null as string | null,
  selectionFocusPath: null as string | null,
  sortKey: "name" as SortKey,
  sortDirection: "asc" as SortDirection,
  loading: false,
  error: "",
});

function resetBrowseState(): void {
  state.currentPath = "";
  state.parentPath = null;
  state.entries = [];
  state.directoryCache = new Map<string, FileEntry[]>();
  state.directoryExpanded = new Set<string>();
  state.treeViewStatus = "";
  state.selectedPaths = [];
  state.selectionAnchorPath = null;
  state.selectionFocusPath = null;
  state.error = "";
}

function isHiddenEntry(entry: FileEntry): boolean {
  return entry.name.startsWith(".");
}

function compareEntries(left: FileEntry, right: FileEntry): number {
  if (left.file_type !== right.file_type) {
    if (left.file_type === "directory") return -1;
    if (right.file_type === "directory") return 1;
  }

  let result = 0;
  switch (state.sortKey) {
    case "size":
      result = left.size - right.size;
      break;
    case "modified_at":
      result = compareApiDateValues(left.modified_at, right.modified_at);
      break;
    case "file_type":
      result = left.file_type.localeCompare(right.file_type);
      break;
    case "name":
    default:
      result = left.name.localeCompare(right.name);
      break;
  }

  return state.sortDirection === "asc" ? result : -result;
}

function normalizeUnixPath(path: string): string {
  const trimmed = String(path || "").trim();
  const segments = trimmed.split("/").filter(Boolean);
  return `${trimmed.startsWith("/") ? "/" : ""}${segments.join("/")}` || "/";
}

function findMatchingRoot(path: string, roots: string[]): string | null {
  return (
    [...roots]
      .sort((left, right) => right.length - left.length)
      .find((root) => path === root || path.startsWith(`${root}/`)) ??
    roots[0] ??
    null
  );
}

function parentPath(path: string): string {
  if (!path || path === "/") {
    return "/";
  }

  const parts = path.split("/").filter(Boolean);
  if (parts.length <= 1) {
    return path.startsWith("/") ? "/" : parts[0] || "/";
  }

  return `/${parts.slice(0, -1).join("/")}`;
}

function getVisibleDirectoryEntries(entries: FileEntry[]): FileEntry[] {
  return entries
    .filter((entry) => entry.file_type === "directory")
    .filter((entry) => state.showHidden || !isHiddenEntry(entry));
}

async function ensureDirectoryLoaded(path: string, options: { force?: boolean } = {}): Promise<void> {
  const agentId = agents.selectedAgentId.value;
  const normalizedPath = normalizeUnixPath(path);
  if (!agentId) {
    return;
  }

  if (!options.force && state.directoryCache.has(normalizedPath)) {
    return;
  }

  state.treeViewStatus = "Loading...";
  try {
    const response = await listFiles(agentId, normalizedPath);
    state.directoryCache.set(response.path, response.entries || []);
  } finally {
    state.treeViewStatus = "";
  }
}

async function ensureTreePath(path: string): Promise<void> {
  const agent = agents.selectedAgent.value;
  if (!agent) {
    return;
  }

  const root = findMatchingRoot(path, agent.root_dirs);
  if (!root) {
    return;
  }

  state.directoryExpanded.add(root);
  await ensureDirectoryLoaded(root);

  if (path === root) {
    return;
  }

  const relative = path.slice(root.length).replace(/^\/+/, "");
  const parts = relative ? relative.split("/") : [];
  let current = root;
  for (const part of parts) {
    current = normalizeUnixPath(`${current}/${part}`);
    const parent = parentPath(current);
    if (parent) {
      state.directoryExpanded.add(parent);
      await ensureDirectoryLoaded(parent);
    }
  }
}

async function expandDirectory(path: string): Promise<void> {
  const normalizedPath = normalizeUnixPath(path);
  state.directoryExpanded.add(normalizedPath);
  await ensureDirectoryLoaded(normalizedPath);
}

function collapseDirectory(path: string): void {
  state.directoryExpanded.delete(normalizeUnixPath(path));
}

async function openPath(path: string) {
  const agentId = agents.selectedAgentId.value;
  if (!agentId) {
    state.error = "No agent selected";
    return;
  }

  state.loading = true;
  state.error = "";

  try {
    const response = await listFiles(agentId, path);
    state.currentPath = response.path;
    state.parentPath = response.parent_path;
    state.entries = response.entries;
    state.directoryCache.set(response.path, response.entries || []);
    state.selectedPaths = [];
    state.selectionAnchorPath = null;
    state.selectionFocusPath = null;
    agents.rememberPath(agentId, response.path);
    await ensureTreePath(response.path);
    return response;
  } catch (error) {
    state.error = error instanceof Error ? error.message : "Failed to load directory";
    throw error;
  } finally {
    state.loading = false;
  }
}

async function selectAgent(agentId: string) {
  agents.setSelectedAgent(agentId);
  const agent = agents.getAgentById(agentId);
  if (!agent) {
    resetBrowseState();
    return;
  }

  const agentView = agents.getOrCreateView(agentId);
  state.directoryCache = agentView.directoryCache;
  state.directoryExpanded = agentView.directoryExpanded;

  const targetPath = agents.getRememberedPath(agentId) || agent.root_dirs[0] || "/";
  await openPath(targetPath);
}

async function initialize(): Promise<void> {
  if (!agents.selectedAgentId.value && agents.agents.value.length > 0) {
    agents.setSelectedAgent(agents.agents.value[0].agent_id);
  }

  if (agents.selectedAgentId.value) {
    await selectAgent(agents.selectedAgentId.value);
  }
}

async function openDirectory(entry: FileEntry): Promise<void> {
  if (entry.file_type !== "directory") {
    return;
  }
  await openPath(entry.path);
}

function setFilterQuery(value: string): void {
  state.filterQuery = value.trim().toLowerCase();
}

function toggleShowHidden(): void {
  state.showHidden = !state.showHidden;
}

function setSelectedPaths(
  paths: string[],
  options: { anchorPath?: string | null; focusPath?: string | null } = {},
): void {
  state.selectedPaths = paths;
  if ("anchorPath" in options) {
    state.selectionAnchorPath = options.anchorPath ?? null;
  }
  if ("focusPath" in options) {
    state.selectionFocusPath = options.focusPath ?? null;
  }
}

function selectSinglePath(path: string): void {
  state.selectedPaths = [path];
  state.selectionAnchorPath = path;
  state.selectionFocusPath = path;
}

function togglePathSelection(path: string): void {
  const next = new Set(state.selectedPaths);
  if (next.has(path)) {
    next.delete(path);
  } else {
    next.add(path);
  }
  state.selectedPaths = Array.from(next);
  state.selectionAnchorPath = path;
  state.selectionFocusPath = path;
}

function setSelectionAnchorPath(path: string | null): void {
  state.selectionAnchorPath = path;
}

function setSelectionFocusPath(path: string | null): void {
  state.selectionFocusPath = path;
}

function setSort(key: SortKey): void {
  if (state.sortKey === key) {
    state.sortDirection = state.sortDirection === "asc" ? "desc" : "asc";
    return;
  }
  state.sortKey = key;
  state.sortDirection = "asc";
}

export function useFilesStore() {
  return {
    state: readonly(state),
    ...toRefs(state),
    directoryEntries: computed(() => state.entries.filter((entry) => entry.file_type === "directory")),
    visibleDirectoryEntries: computed(() => getVisibleDirectoryEntries(state.entries)),
    visibleEntries: computed(() =>
      state.entries
        .filter((entry) => state.showHidden || !isHiddenEntry(entry))
        .filter((entry) => {
          if (!state.filterQuery) return true;
          return entry.name.toLowerCase().includes(state.filterQuery);
        })
        .slice()
        .sort(compareEntries),
    ),
    initialize,
    openPath,
    openDirectory,
    selectAgent,
    resetBrowseState,
    ensureDirectoryLoaded,
    expandDirectory,
    collapseDirectory,
    setFilterQuery,
    toggleShowHidden,
    setSelectedPaths,
    selectSinglePath,
    togglePathSelection,
    setSelectionAnchorPath,
    setSelectionFocusPath,
    setSort,
  };
}
