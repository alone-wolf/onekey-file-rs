import { computed, reactive, readonly, toRefs } from "vue";
import { useUiStore } from "./ui";
import { useFilesStore } from "./files";
import { useResourcesStore } from "./resources";
import {
  buildAgentHomePath,
  buildAgentsHomePath,
  buildVirtualPath,
  getVirtualPathParent,
  normalizeVirtualPath,
  parseVirtualNavigationPath,
} from "@/lib/virtual-path";

export const NAVIGATION_HISTORY_PUSH = "push";
export const NAVIGATION_HISTORY_REPLACE = "replace";
export const NAVIGATION_HISTORY_SILENT = "silent";

export type NavigationHistoryMode =
  | typeof NAVIGATION_HISTORY_PUSH
  | typeof NAVIGATION_HISTORY_REPLACE
  | typeof NAVIGATION_HISTORY_SILENT;

interface NavigationStateValue {
  virtualPath: string;
}

interface LegacyNavigationStateValue {
  agentId: string;
  path: string;
}

interface NavigationActionOptions {
  history?: NavigationHistoryMode;
  showError?: boolean;
  syncTree?: boolean;
}

const resources = useResourcesStore();
const files = useFilesStore();
const ui = useUiStore();

const state = reactive({
  mode: "display" as "display" | "edit",
  draftPath: "",
  lastCommittedPath: "",
  error: "",
  isComposing: false,
  submitting: false,
  navigationPending: false,
  historyListenerInstalled: false,
});

let popstateHandler: ((event: PopStateEvent) => void | Promise<void>) | null = null;

function normalizeNavigationState(value: unknown): NavigationStateValue | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as { virtualPath?: string; virtual_path?: string };
  const virtualPath = String(candidate.virtualPath || candidate.virtual_path || "").trim();
  if (!virtualPath) {
    return null;
  }

  return {
    virtualPath: normalizeVirtualPath(virtualPath),
  };
}

function normalizeLegacyState(value: unknown): LegacyNavigationStateValue | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as { agentId?: string; agent?: string; path?: string };
  const agentId = String(candidate.agentId || candidate.agent || "").trim();
  const path = String(candidate.path || "").trim();
  if (!agentId && !path) {
    return null;
  }

  return { agentId, path };
}

export function readNavigationStateFromUrl(
  locationLike: Location = window.location,
): NavigationStateValue | null {
  const url = new URL(locationLike.href);
  const virtualPath = url.searchParams.get("virtual_path")?.trim() || "";
  if (!virtualPath) {
    return null;
  }

  return {
    virtualPath: normalizeVirtualPath(virtualPath),
  };
}

export function readLegacyNavigationStateFromUrl(
  locationLike: Location = window.location,
): LegacyNavigationStateValue | null {
  const url = new URL(locationLike.href);
  const agentId = url.searchParams.get("agent")?.trim() || "";
  const path = url.searchParams.get("path")?.trim() || "";
  if (!agentId && !path) {
    return null;
  }
  return { agentId, path };
}

export function buildNavigationUrl(
  navigationState: NavigationStateValue,
  locationLike: Location = window.location,
): string {
  const url = new URL(locationLike.href);
  url.search = "";
  if (navigationState.virtualPath) {
    url.searchParams.set("virtual_path", navigationState.virtualPath);
  }
  const search = url.searchParams.toString();
  return `${url.pathname}${search ? `?${search}` : ""}`;
}

export function writeNavigationHistory(
  nextState: NavigationStateValue,
  mode: NavigationHistoryMode,
): void {
  if (mode === NAVIGATION_HISTORY_SILENT) {
    return;
  }

  const normalized = normalizeNavigationState(nextState);
  if (!normalized?.virtualPath) {
    return;
  }

  const current =
    normalizeNavigationState(readNavigationStateFromUrl()) ||
    normalizeNavigationState(window.history.state);

  if (mode === NAVIGATION_HISTORY_PUSH && current?.virtualPath === normalized.virtualPath) {
    return;
  }

  const url = buildNavigationUrl(normalized);
  if (mode === NAVIGATION_HISTORY_REPLACE) {
    window.history.replaceState(normalized, "", url);
  } else {
    window.history.pushState(normalized, "", url);
  }
}

function setPathBarError(message: string): void {
  state.error = message;
  if (message) {
    ui.pushToast(message, "error", 3600);
  }
}

function resetPathBarState(): void {
  state.mode = "display";
  state.draftPath = files.currentPath.value || state.lastCommittedPath || "";
  state.error = "";
  state.isComposing = false;
  state.submitting = false;
}

function syncCommittedPath(path: string): void {
  state.lastCommittedPath = path;
  state.draftPath = path;
  state.error = "";
  state.mode = "display";
  state.submitting = false;
  state.isComposing = false;
}

async function openVirtualPath(
  virtualPath: string,
  options: NavigationActionOptions = {},
): Promise<{ ok: boolean; error?: Error }> {
  const { history = NAVIGATION_HISTORY_PUSH, showError = true, syncTree = true } = options;
  state.navigationPending = true;
  try {
    const normalized = normalizeVirtualPath(virtualPath);
    await files.openPath(normalized, { syncTree });
    syncCommittedPath(files.currentPath.value);
    writeNavigationHistory({ virtualPath: files.currentPath.value }, history);
    const location = files.currentLocation.value;
    if (location) {
      resources.setFocusedAgent(location.agent_id);
    } else {
      const parsed = parseVirtualNavigationPath(files.currentPath.value);
      if (parsed.agentId) {
        resources.setFocusedAgent(parsed.agentId);
      }
    }
    return { ok: true };
  } catch (error) {
    const resolvedError = error instanceof Error ? error : new Error("Open path failed");
    if (showError) {
      setPathBarError(resolvedError.message);
    }
    return { ok: false, error: resolvedError };
  } finally {
    state.navigationPending = false;
  }
}

async function navigateToAgent(agentId: string, options: NavigationActionOptions = {}) {
  if (!resources.getAgentById(agentId)) {
    const error = new Error(`Agent not found: ${agentId}`);
    if (options.showError !== false) {
      setPathBarError(error.message);
    }
    return { ok: false, error };
  }

  resources.setFocusedAgent(agentId);
  return openVirtualPath(buildAgentHomePath(agentId), options);
}

async function navigateToPath(path: string, options: NavigationActionOptions = {}) {
  return openVirtualPath(path, options);
}

function buildLegacyVirtualPath(agentId: string, path: string): string | null {
  const mapped = resources.realPathToVirtualPath(agentId, path);
  if (mapped) {
    return mapped;
  }

  const root = resources.getDefaultRoot(agentId);
  if (!root) {
    return null;
  }

  return buildVirtualPath(agentId, root.alias);
}

async function resolveInitialNavigation() {
  const virtualState =
    normalizeNavigationState(readNavigationStateFromUrl()) ||
    normalizeNavigationState(window.history.state);
  if (virtualState?.virtualPath) {
    await openVirtualPath(virtualState.virtualPath, {
      history: NAVIGATION_HISTORY_REPLACE,
      showError: true,
    });
    return;
  }

  const legacyState =
    readLegacyNavigationStateFromUrl() || normalizeLegacyState(window.history.state);
  if (legacyState?.agentId) {
    const nextVirtualPath = buildLegacyVirtualPath(legacyState.agentId, legacyState.path);
    if (nextVirtualPath) {
      await openVirtualPath(nextVirtualPath, {
        history: NAVIGATION_HISTORY_REPLACE,
        showError: true,
      });
      return;
    }
  }

  await openVirtualPath(buildAgentsHomePath(), {
    history: NAVIGATION_HISTORY_REPLACE,
    showError: false,
  });
}

function installHistoryListener(): void {
  if (state.historyListenerInstalled) {
    return;
  }

  popstateHandler = async (event: PopStateEvent) => {
    resetPathBarState();
    const navigationState =
      normalizeNavigationState(event.state) || normalizeNavigationState(readNavigationStateFromUrl());
    if (navigationState?.virtualPath) {
      await openVirtualPath(navigationState.virtualPath, {
        history: NAVIGATION_HISTORY_SILENT,
        showError: true,
      });
      return;
    }

    const legacyState = normalizeLegacyState(event.state) || readLegacyNavigationStateFromUrl();
    if (legacyState?.agentId) {
      const nextVirtualPath = buildLegacyVirtualPath(legacyState.agentId, legacyState.path);
      if (nextVirtualPath) {
        await openVirtualPath(nextVirtualPath, {
          history: NAVIGATION_HISTORY_SILENT,
          showError: true,
        });
      }
    }
  };

  window.addEventListener("popstate", popstateHandler);
  state.historyListenerInstalled = true;
}

function uninstallHistoryListener(): void {
  if (!state.historyListenerInstalled || !popstateHandler) {
    return;
  }

  window.removeEventListener("popstate", popstateHandler);
  popstateHandler = null;
  state.historyListenerInstalled = false;
}

function enterPathBarEditMode(): void {
  if (!files.currentPath.value) {
    return;
  }

  state.mode = "edit";
  state.submitting = false;
  state.isComposing = false;
  state.error = "";
  state.draftPath = files.currentPath.value || state.lastCommittedPath || "/";
}

function exitPathBarEditMode(): void {
  resetPathBarState();
}

async function submitPathBarDraft() {
  const rawPath = String(state.draftPath || "").trim();
  if (!rawPath) {
    setPathBarError("Path is required");
    return { ok: false, error: new Error("Path is required") };
  }

  const parsed = parseVirtualNavigationPath(rawPath);
  if (parsed.kind === "invalid") {
    setPathBarError("Only /agents, /agents/{agent}, and /agents/{agent}/{root}/... are supported");
    return { ok: false, error: new Error("Virtual path is required") };
  }

  const targetPath = normalizeVirtualPath(rawPath);
  if (targetPath === files.currentPath.value) {
    exitPathBarEditMode();
    return { ok: true };
  }

  state.submitting = true;
  state.error = "";
  return openVirtualPath(targetPath, { showError: false });
}

async function copyCurrentPath(): Promise<void> {
  const value = files.currentPath.value || state.lastCommittedPath || "";
  if (!value) {
    return;
  }

  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "absolute";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

async function openParentDirectory() {
  const nextPath = files.parentPath.value || getVirtualPathParent(files.currentPath.value || "");
  if (!nextPath) {
    return { ok: false, error: new Error("No current path") };
  }

  return navigateToPath(nextPath);
}

async function initialize() {
  await resources.loadResources();
  await resolveInitialNavigation();
}

function buildBreadcrumbs(path: string): Array<{ label: string; path: string }> {
  if (!path) {
    return [];
  }

  const parsed = parseVirtualNavigationPath(path);
  if (parsed.kind === "invalid") {
    return [];
  }

  const breadcrumbs: Array<{ label: string; path: string }> = [
    {
      label: "Agents",
      path: buildAgentsHomePath(),
    },
  ];

  if (parsed.kind === "home") {
    return breadcrumbs;
  }

  const agentPath = buildAgentHomePath(parsed.agentId);
  const agent = resources.getAgentById(parsed.agentId);
  breadcrumbs.push({
    label: agent?.display_name || parsed.agentId,
    path: agentPath,
  });

  if (parsed.kind === "agent") {
    return breadcrumbs;
  }

  const rootPath = buildVirtualPath(parsed.agentId, parsed.rootAlias);
  const root = resources.getRootByAlias(parsed.agentId, parsed.rootAlias);
  breadcrumbs.push({
    label: root?.display_name || parsed.rootAlias,
    path: rootPath,
  });

  if (parsed.kind === "root") {
    return breadcrumbs;
  }

  let currentPath = rootPath;
  for (const segment of parsed.relativePath.split("/").filter(Boolean)) {
    currentPath = `${currentPath}/${segment}`;
    breadcrumbs.push({
      label: segment,
      path: currentPath,
    });
  }

  return breadcrumbs;
}

export function useNavigationStore() {
  return {
    state: readonly(state),
    ...toRefs(state),
    currentRoot: computed(() => files.currentLocation.value?.root_id ?? ""),
    breadcrumbs: computed(() => buildBreadcrumbs(files.currentPath.value)),
    initialize,
    installHistoryListener,
    uninstallHistoryListener,
    navigateToAgent,
    navigateToPath,
    openParentDirectory,
    readNavigationStateFromUrl,
    buildNavigationUrl,
    writeNavigationHistory,
    enterPathBarEditMode,
    exitPathBarEditMode,
    submitPathBarDraft,
    copyCurrentPath,
  };
}
