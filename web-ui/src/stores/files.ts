import { computed, reactive, readonly, toRefs } from "vue";
import { compareApiDateValues } from "@/lib/datetime";
import {
  buildAgentHomePath,
  getVirtualPathParent,
  normalizeVirtualPath,
  parseVirtualNavigationPath,
} from "@/lib/virtual-path";
import type {
  FilesHomeItem,
  VirtualFileEntry,
  VirtualFileSearchResponse,
  VirtualPathLocation,
} from "@/types/resources";
import { listVirtualFiles, searchVirtualFiles } from "@/api/virtual-fs";
import type { FileNameMatchMode, FileEntryType, IsoDateTime } from "@/types/api";
import { useResourcesStore } from "./resources";

type SortKey = "name" | "file_type" | "size" | "modified_at";
type SortDirection = "asc" | "desc";
type ViewKind = "directory" | "virtual-home";
type HomeScope = "none" | "agents" | "agent";

const resources = useResourcesStore();

const state = reactive({
  currentPath: "",
  currentLocation: null as VirtualPathLocation | null,
  parentPath: "" as string | null,
  currentViewKind: "virtual-home" as ViewKind,
  currentHomeScope: "none" as HomeScope,
  currentHomeAgentId: "",
  entries: [] as VirtualFileEntry[],
  directoryCache: new Map<string, VirtualFileEntry[]>(),
  directoryExpanded: new Set<string>(),
  treeViewStatus: "",
  filterQuery: "",
  showHidden: false,
  selectedPaths: [] as string[],
  selectionAnchorPath: null as string | null,
  selectionFocusPath: null as string | null,
  searchMode: false,
  searchLoading: false,
  searchError: "",
  searchResults: [] as VirtualFileEntry[],
  searchBasePath: "",
  searchBaseLocation: null as VirtualPathLocation | null,
  searchTotal: 0,
  searchTruncated: false,
  searchTookMs: 0,
  searchRequest: {
    recursive: true,
    name: "",
    name_match_mode: "contains" as FileNameMatchMode,
    file_types: [] as FileEntryType[],
    extensions: [] as string[],
    size_min: null as number | null,
    size_max: null as number | null,
    modified_after: null as IsoDateTime | null,
    modified_before: null as IsoDateTime | null,
    include_hidden: false,
    case_sensitive: false,
    limit: 500,
  },
  searchSelectedPaths: [] as string[],
  searchSelectionAnchorPath: null as string | null,
  searchSelectionFocusPath: null as string | null,
  sortKey: "name" as SortKey,
  sortDirection: "asc" as SortDirection,
  loading: false,
  error: "",
});

function resetBrowseState(): void {
  state.currentPath = "";
  state.currentLocation = null;
  state.parentPath = null;
  state.currentViewKind = "virtual-home";
  state.currentHomeScope = "none";
  state.currentHomeAgentId = "";
  state.entries = [];
  state.directoryCache = new Map<string, VirtualFileEntry[]>();
  state.directoryExpanded = new Set<string>();
  state.treeViewStatus = "";
  state.selectedPaths = [];
  state.selectionAnchorPath = null;
  state.selectionFocusPath = null;
  state.searchMode = false;
  state.searchLoading = false;
  state.searchError = "";
  state.searchResults = [];
  state.searchBasePath = "";
  state.searchBaseLocation = null;
  state.searchTotal = 0;
  state.searchTruncated = false;
  state.searchTookMs = 0;
  state.searchSelectedPaths = [];
  state.searchSelectionAnchorPath = null;
  state.searchSelectionFocusPath = null;
  state.error = "";
}

function resetSelections(): void {
  state.selectedPaths = [];
  state.selectionAnchorPath = null;
  state.selectionFocusPath = null;
  state.searchSelectedPaths = [];
  state.searchSelectionAnchorPath = null;
  state.searchSelectionFocusPath = null;
}

function resetSearchState(): void {
  state.searchMode = false;
  state.searchLoading = false;
  state.searchError = "";
  state.searchResults = [];
  state.searchBasePath = "";
  state.searchBaseLocation = null;
  state.searchTotal = 0;
  state.searchTruncated = false;
  state.searchTookMs = 0;
}

function applyVirtualHome(path: string): void {
  const parsed = parseVirtualNavigationPath(path);
  if (parsed.kind === "invalid" || parsed.kind === "root" || parsed.kind === "directory") {
    throw new Error(`Unsupported virtual home path: ${path}`);
  }

  if (parsed.kind === "agent" && !resources.getAgentById(parsed.agentId)) {
    throw new Error(`Agent not found: ${parsed.agentId}`);
  }

  state.currentPath = parsed.virtualPath;
  state.currentLocation = null;
  state.parentPath = getVirtualPathParent(parsed.virtualPath);
  state.currentViewKind = "virtual-home";
  state.currentHomeScope = parsed.kind === "home" ? "agents" : "agent";
  state.currentHomeAgentId = parsed.agentId;
  state.entries = [];
  resetSearchState();
  resetSelections();
  if (parsed.agentId) {
    state.directoryExpanded.add(`agent:${parsed.agentId}`);
  }
}

function isHiddenEntry(entry: VirtualFileEntry): boolean {
  return entry.name.startsWith(".");
}

function compareEntries(left: VirtualFileEntry, right: VirtualFileEntry): number {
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

function getVisibleDirectoryEntries(entries: VirtualFileEntry[]): VirtualFileEntry[] {
  return entries
    .filter((entry) => entry.file_type === "directory")
    .filter((entry) => state.showHidden || !isHiddenEntry(entry));
}

function normalizeTreeExpandKey(key: string): string {
  return key.startsWith("agent:") ? key : normalizeVirtualPath(key);
}

async function ensureDirectoryLoaded(
  virtualPath: string,
  options: { force?: boolean } = {},
): Promise<void> {
  const normalizedPath = normalizeVirtualPath(virtualPath);
  const parsed = parseVirtualNavigationPath(normalizedPath);
  if (parsed.kind === "invalid" || parsed.kind === "home" || parsed.kind === "agent") {
    return;
  }

  if (!options.force && state.directoryCache.has(normalizedPath)) {
    return;
  }

  state.treeViewStatus = "Loading...";
  try {
    const response = await listVirtualFiles(normalizedPath);
    state.directoryCache.set(response.path, response.entries || []);
  } finally {
    state.treeViewStatus = "";
  }
}

async function ensureTreePath(path: string): Promise<void> {
  let current = normalizeVirtualPath(path);
  const chain: string[] = [];
  const parsedCurrent = parseVirtualNavigationPath(current);
  if (parsedCurrent.agentId) {
    state.directoryExpanded.add(`agent:${parsedCurrent.agentId}`);
  }

  while (true) {
    const parsed = parseVirtualNavigationPath(current);
    if (parsed.kind === "root" || parsed.kind === "directory") {
      chain.unshift(current);
    }
    const parent = getVirtualPathParent(current);
    if (!parent) {
      break;
    }
    current = parent;
  }

  for (const item of chain) {
    state.directoryExpanded.add(item);
    await ensureDirectoryLoaded(item);
  }
}

async function expandDirectory(path: string): Promise<void> {
  const normalizedPath = normalizeTreeExpandKey(path);
  state.directoryExpanded.add(normalizedPath);
  if (normalizedPath.startsWith("agent:")) {
    return;
  }
  await ensureDirectoryLoaded(normalizedPath);
}

function collapseDirectory(path: string): void {
  state.directoryExpanded.delete(normalizeTreeExpandKey(path));
}

function collapseAllTreeNodes(): void {
  state.directoryExpanded.clear();
}

async function openPath(path: string, options: { syncTree?: boolean } = {}) {
  const { syncTree = true } = options;
  const normalizedPath = normalizeVirtualPath(path);
  const parsed = parseVirtualNavigationPath(normalizedPath);
  if (parsed.kind === "invalid") {
    const error = new Error(`Unsupported virtual path: ${normalizedPath}`);
    state.error = error.message;
    throw error;
  }

  if (parsed.kind === "home" || parsed.kind === "agent") {
    state.loading = true;
    state.error = "";
    try {
      applyVirtualHome(normalizedPath);
    } finally {
      state.loading = false;
    }
    return null;
  }

  state.loading = true;
  state.error = "";

  try {
    const response = await listVirtualFiles(normalizedPath);
    resetSearchState();
    state.currentPath = response.path;
    state.currentLocation = response.location;
    state.parentPath = response.parent_path;
    state.currentViewKind = "directory";
    state.currentHomeScope = "none";
    state.currentHomeAgentId = "";
    state.entries = response.entries;
    state.directoryExpanded.add(`agent:${response.location.agent_id}`);
    state.directoryCache.set(response.path, response.entries || []);
    resetSelections();
    if (syncTree) {
      await ensureTreePath(response.path);
    }
    return response;
  } catch (error) {
    state.error = error instanceof Error ? error.message : "Failed to load directory";
    throw error;
  } finally {
    state.loading = false;
  }
}

async function runSearch(requestOverrides: Partial<typeof state.searchRequest> = {}): Promise<VirtualFileSearchResponse> {
  if (state.currentViewKind !== "directory" || !state.currentLocation) {
    throw new Error("Search is only available inside a mounted folder");
  }

  const basePath = state.currentPath;
  if (!basePath) {
    throw new Error("No base path available for search");
  }

  const request = {
    ...state.searchRequest,
    ...requestOverrides,
    base_path: undefined,
  };

  if (requestOverrides.name !== undefined) {
    request.name = requestOverrides.name ?? "";
  }

  state.searchMode = true;
  state.searchLoading = true;
  state.searchError = "";
  state.searchResults = [];
  state.searchBasePath = basePath;
  state.searchBaseLocation = state.currentLocation;
  state.searchTotal = 0;
  state.searchTruncated = false;
  state.searchTookMs = 0;
  state.searchRequest = {
    ...state.searchRequest,
    ...requestOverrides,
    name: request.name ?? "",
  };
  state.searchSelectedPaths = [];
  state.searchSelectionAnchorPath = null;
  state.searchSelectionFocusPath = null;

  try {
    const response = await searchVirtualFiles(basePath, {
      recursive: request.recursive,
      name: request.name?.trim() || null,
      name_match_mode: request.name_match_mode,
      file_types: request.file_types,
      extensions: request.extensions,
      size_min: request.size_min,
      size_max: request.size_max,
      modified_after: request.modified_after,
      modified_before: request.modified_before,
      include_hidden: request.include_hidden,
      case_sensitive: request.case_sensitive,
      limit: request.limit,
    });

    state.searchResults = response.items;
    state.searchBasePath = response.base_path;
    state.searchBaseLocation = response.base_location;
    state.searchTotal = response.total;
    state.searchTruncated = response.truncated;
    state.searchTookMs = response.took_ms;
    return response;
  } catch (error) {
    state.searchError = error instanceof Error ? error.message : "Search failed";
    throw error;
  } finally {
    state.searchLoading = false;
  }
}

function exitSearchMode(): void {
  resetSearchState();
  state.searchSelectedPaths = [];
  state.searchSelectionAnchorPath = null;
  state.searchSelectionFocusPath = null;
}

async function openDirectory(entry: VirtualFileEntry): Promise<void> {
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
  if (state.searchMode) {
    state.searchSelectedPaths = paths;
    if ("anchorPath" in options) {
      state.searchSelectionAnchorPath = options.anchorPath ?? null;
    }
    if ("focusPath" in options) {
      state.searchSelectionFocusPath = options.focusPath ?? null;
    }
    return;
  }

  state.selectedPaths = paths;
  if ("anchorPath" in options) {
    state.selectionAnchorPath = options.anchorPath ?? null;
  }
  if ("focusPath" in options) {
    state.selectionFocusPath = options.focusPath ?? null;
  }
}

function selectSinglePath(path: string): void {
  if (state.searchMode) {
    state.searchSelectedPaths = [path];
    state.searchSelectionAnchorPath = path;
    state.searchSelectionFocusPath = path;
    return;
  }

  state.selectedPaths = [path];
  state.selectionAnchorPath = path;
  state.selectionFocusPath = path;
}

function togglePathSelection(path: string): void {
  const currentPaths = state.searchMode ? state.searchSelectedPaths : state.selectedPaths;
  const next = new Set(currentPaths);
  if (next.has(path)) {
    next.delete(path);
  } else {
    next.add(path);
  }
  if (state.searchMode) {
    state.searchSelectedPaths = Array.from(next);
    state.searchSelectionAnchorPath = path;
    state.searchSelectionFocusPath = path;
    return;
  }

  state.selectedPaths = Array.from(next);
  state.selectionAnchorPath = path;
  state.selectionFocusPath = path;
}

function setSelectionAnchorPath(path: string | null): void {
  if (state.searchMode) {
    state.searchSelectionAnchorPath = path;
    return;
  }
  state.selectionAnchorPath = path;
}

function setSelectionFocusPath(path: string | null): void {
  if (state.searchMode) {
    state.searchSelectionFocusPath = path;
    return;
  }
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
  const isDirectoryView = computed(() => state.currentViewKind === "directory");
  const isHomeView = computed(() => state.currentViewKind === "virtual-home");
  const activeEntries = computed(() => (state.searchMode ? state.searchResults : state.entries));
  const activeSelectedPaths = computed(() =>
    state.searchMode ? state.searchSelectedPaths : state.selectedPaths,
  );
  const activeSelectionAnchorPath = computed(() =>
    state.searchMode ? state.searchSelectionAnchorPath : state.selectionAnchorPath,
  );
  const activeSelectionFocusPath = computed(() =>
    state.searchMode ? state.searchSelectionFocusPath : state.selectionFocusPath,
  );
  const directoryEntries = computed(() =>
    state.entries.filter((entry) => entry.file_type === "directory"),
  );
  const visibleDirectoryEntries = computed(() => getVisibleDirectoryEntries(state.entries));
  const homeEntries = computed<FilesHomeItem[]>(() => {
    const filter = state.filterQuery;
    const matches = (item: FilesHomeItem) => {
      if (!filter) {
        return true;
      }
      const haystack = [item.label, item.description, item.meta]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(filter);
    };

    if (state.currentViewKind !== "virtual-home") {
      return [];
    }

    if (state.currentHomeScope === "agents") {
      return resources.visibleAgents.value
        .map((agent) => {
          const roots = resources.getRootsByAgentId(agent.agent_id);
          return {
            kind: "agent" as const,
            id: `agent:${agent.agent_id}`,
            label: agent.display_name,
            path: buildAgentHomePath(agent.agent_id),
            description: agent.agent_id,
            meta: `${agent.hostname} • ${roots.length} mount${roots.length === 1 ? "" : "s"}`,
            agent_id: agent.agent_id,
            online: agent.status === "online",
          };
        })
        .filter(matches);
    }

    if (state.currentHomeScope === "agent" && state.currentHomeAgentId) {
      const agent = resources.getAgentById(state.currentHomeAgentId);
      const online = agent?.status === "online";
      return resources
        .getRootsByAgentId(state.currentHomeAgentId)
        .map((root) => ({
          kind: "managed_root" as const,
          id: `root:${root.root_id}`,
          label: root.display_name,
          path: root.virtual_path_prefix,
          description: root.real_path,
          meta: root.alias,
          agent_id: root.agent_id,
          root_id: root.root_id,
          online,
          readonly: root.readonly,
          disabled: !online,
        }))
        .filter(matches);
    }

    return [];
  });
  const homeEmptyCopy = computed(() => {
    if (state.currentHomeScope === "agent") {
      return state.filterQuery
        ? "No mounted paths match the current filter."
        : "No mounted paths are available for this agent.";
    }

    return state.filterQuery ? "No agents match the current filter." : "No agents available.";
  });
  const visibleEntries = computed(() =>
    (state.searchMode ? state.searchResults : state.entries)
      .filter((entry) => state.showHidden || !isHiddenEntry(entry))
      .filter((entry) => {
        if (!state.filterQuery) return true;
        return entry.name.toLowerCase().includes(state.filterQuery);
      })
      .slice()
      .sort(compareEntries),
  );
  const currentItemCount = computed(() =>
    state.currentViewKind === "virtual-home" ? homeEntries.value.length : visibleEntries.value.length,
  );

  return {
    state: readonly(state),
    ...toRefs(state),
    isDirectoryView,
    isHomeView,
    activeEntries,
    activeSelectedPaths,
    activeSelectionAnchorPath,
    activeSelectionFocusPath,
    directoryEntries,
    visibleDirectoryEntries,
    homeEntries,
    homeEmptyCopy,
    currentItemCount,
    visibleEntries,
    openPath,
    openDirectory,
    runSearch,
    exitSearchMode,
    resetBrowseState,
    ensureDirectoryLoaded,
    expandDirectory,
    collapseDirectory,
    collapseAllTreeNodes,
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
