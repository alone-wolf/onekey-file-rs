import { computed, reactive, readonly, toRefs } from "vue";
import { useUiStore } from "./ui";
import { useAgentsStore } from "./agents";
import { useFilesStore } from "./files";

export const NAVIGATION_HISTORY_PUSH = "push";
export const NAVIGATION_HISTORY_REPLACE = "replace";
export const NAVIGATION_HISTORY_SILENT = "silent";

export type NavigationHistoryMode =
  | typeof NAVIGATION_HISTORY_PUSH
  | typeof NAVIGATION_HISTORY_REPLACE
  | typeof NAVIGATION_HISTORY_SILENT;

interface NavigationStateValue {
  agentId: string;
  path: string;
}

interface NavigationActionOptions {
  history?: NavigationHistoryMode;
  targetPath?: string | null;
  showError?: boolean;
  fallbackToRoot?: boolean;
}

const agents = useAgentsStore();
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

function normalizeUnixPath(path: string): string {
  const trimmed = String(path || "").trim();
  const segments = trimmed.split("/").filter(Boolean);
  return `${trimmed.startsWith("/") ? "/" : ""}${segments.join("/")}` || "/";
}

function isAbsolutePath(path: string): boolean {
  return String(path || "").startsWith("/");
}

function normalizeNavigationState(value: unknown): NavigationStateValue | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as {
    agentId?: string;
    agent?: string;
    path?: string;
  };
  const agentId = String(candidate.agentId || candidate.agent || "").trim();
  const path = String(candidate.path || "").trim();

  if (!agentId && !path) {
    return null;
  }

  return {
    agentId,
    path,
  };
}

export function readNavigationStateFromUrl(
  locationLike: Location = window.location,
): NavigationStateValue | null {
  const url = new URL(locationLike.href);
  const agentId = url.searchParams.get("agent")?.trim() || "";
  const path = url.searchParams.get("path")?.trim() || "";

  if (!agentId && !path) {
    return null;
  }

  return {
    agentId,
    path,
  };
}

export function buildNavigationUrl(
  navigationState: NavigationStateValue,
  locationLike: Location = window.location,
): string {
  const url = new URL(locationLike.href);
  url.search = "";

  if (navigationState.agentId) {
    url.searchParams.set("agent", navigationState.agentId);
  } else {
    url.searchParams.delete("agent");
  }

  if (navigationState.path) {
    url.searchParams.set("path", navigationState.path);
  } else {
    url.searchParams.delete("path");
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
  if (!normalized?.agentId || !normalized.path) {
    return;
  }

  const current =
    normalizeNavigationState(readNavigationStateFromUrl()) ||
    normalizeNavigationState(window.history.state);

  if (
    mode === NAVIGATION_HISTORY_PUSH &&
    current?.agentId === normalized.agentId &&
    current?.path === normalized.path
  ) {
    return;
  }

  const url = buildNavigationUrl(normalized);
  if (mode === NAVIGATION_HISTORY_REPLACE) {
    window.history.replaceState(normalized, "", url);
  } else {
    window.history.pushState(normalized, "", url);
  }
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

function buildBreadcrumbs(path: string, root: string | null): Array<{ label: string; path: string }> {
  if (!path) {
    return [];
  }

  if (!root) {
    return [{ label: path, path }];
  }

  const breadcrumbs = [{ label: root.split("/").filter(Boolean).at(-1) || root || "/", path: root }];
  if (path === root) {
    return breadcrumbs;
  }

  const relative = path.slice(root.length).replace(/^\/+/, "");
  const parts = relative ? relative.split("/") : [];
  let current = root;
  for (const part of parts) {
    current = normalizeUnixPath(`${current}/${part}`);
    breadcrumbs.push({
      label: part,
      path: current,
    });
  }
  return breadcrumbs;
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

function setPathBarError(message: string): void {
  state.error = message;
  if (message) {
    ui.pushToast(message, "error", 3600);
  }
}

async function selectAgent(agentId: string, options: NavigationActionOptions = {}) {
  const {
    history = NAVIGATION_HISTORY_PUSH,
    targetPath = null,
    showError = true,
    fallbackToRoot = true,
  } = options;

  agents.setSelectedAgent(agentId);
  files.resetBrowseState();
  files.setFilterQuery("");
  files.setSelectedPaths([]);
  resetPathBarState();

  const agent = agents.getAgentById(agentId);
  if (!agent) {
    if (showError) {
      setPathBarError(`Agent not available: ${agentId}`);
    }
    return { ok: false, error: new Error(`Agent not available: ${agentId}`) };
  }

  const rootPath = agent.root_dirs[0] || "/";
  const desiredPath = targetPath || agents.getRememberedPath(agentId) || rootPath;

  state.navigationPending = true;
  try {
    let response = await files.openPath(desiredPath);

    if (!response && fallbackToRoot && desiredPath !== rootPath) {
      response = await files.openPath(rootPath);
    }

    syncCommittedPath(files.currentPath.value);
    writeNavigationHistory(
      {
        agentId: agents.selectedAgentId.value,
        path: files.currentPath.value,
      },
      history,
    );

    return { ok: true, data: response };
  } catch (error) {
    if (showError) {
      setPathBarError(error instanceof Error ? error.message : "Open path failed");
    }
    return {
      ok: false,
      error: error instanceof Error ? error : new Error("Open path failed"),
    };
  } finally {
    state.navigationPending = false;
  }
}

async function openPath(path: string, options: NavigationActionOptions = {}) {
  const { history = NAVIGATION_HISTORY_PUSH, showError = true } = options;

  if (!agents.selectedAgentId.value) {
    return { ok: false, error: new Error("No agent selected") };
  }

  const normalizedPath = normalizeUnixPath(path);
  if (normalizedPath === files.currentPath.value) {
    syncCommittedPath(normalizedPath);
    return { ok: true };
  }

  state.navigationPending = true;
  try {
    const response = await files.openPath(normalizedPath);
    syncCommittedPath(files.currentPath.value);
    writeNavigationHistory(
      {
        agentId: agents.selectedAgentId.value,
        path: files.currentPath.value,
      },
      history,
    );
    return { ok: true, data: response };
  } catch (error) {
    if (showError) {
      setPathBarError(error instanceof Error ? error.message : "Open path failed");
    }
    return {
      ok: false,
      error: error instanceof Error ? error : new Error("Open path failed"),
    };
  } finally {
    state.navigationPending = false;
  }
}

async function navigateToAgent(agentId: string, options: NavigationActionOptions = {}) {
  return selectAgent(agentId, {
    history: NAVIGATION_HISTORY_PUSH,
    ...options,
  });
}

async function navigateToPath(path: string, options: NavigationActionOptions = {}) {
  return openPath(path, {
    history: NAVIGATION_HISTORY_PUSH,
    ...options,
  });
}

async function restoreNavigationFromHistory(
  navigationState: NavigationStateValue | null,
  options: NavigationActionOptions = {},
) {
  const { history = NAVIGATION_HISTORY_REPLACE, showError = true } = options;
  const normalized = normalizeNavigationState(navigationState);
  const fallbackAgentId = agents.agents.value[0]?.agent_id || "";

  if (!fallbackAgentId) {
    return { ok: false, error: new Error("No agent connected") };
  }

  const targetAgentId = normalized?.agentId || fallbackAgentId;
  if (!agents.agents.value.some((agent) => agent.agent_id === targetAgentId)) {
    return selectAgent(fallbackAgentId, {
      history: NAVIGATION_HISTORY_REPLACE,
      showError,
    });
  }

  if (normalized?.path) {
    const restored = await selectAgent(targetAgentId, {
      history,
      targetPath: normalized.path,
      showError: false,
      fallbackToRoot: false,
    });

    if (restored.ok) {
      return restored;
    }

    return selectAgent(targetAgentId, {
      history: NAVIGATION_HISTORY_REPLACE,
      showError,
    });
  }

  return selectAgent(targetAgentId, {
    history,
    showError,
  });
}

async function resolveInitialNavigation() {
  const navigationState = normalizeNavigationState(readNavigationStateFromUrl());

  if (!navigationState) {
    await restoreNavigationFromHistory(
      {
        agentId: agents.agents.value[0]?.agent_id || "",
        path: "",
      },
      {
        history: NAVIGATION_HISTORY_REPLACE,
        showError: false,
      },
    );
    return;
  }

  await restoreNavigationFromHistory(navigationState, {
    history: NAVIGATION_HISTORY_REPLACE,
    showError: true,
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

    await restoreNavigationFromHistory(navigationState, {
      history: NAVIGATION_HISTORY_SILENT,
      showError: true,
    });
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
  if (!agents.selectedAgentId.value) {
    return;
  }

  state.mode = "edit";
  state.submitting = false;
  state.isComposing = false;
  state.error = "";
  state.draftPath =
    files.currentPath.value ||
    state.lastCommittedPath ||
    agents.selectedAgent.value?.root_dirs[0] ||
    "/";
}

function exitPathBarEditMode(): void {
  resetPathBarState();
}

async function submitPathBarDraft() {
  const rawPath = String(state.draftPath || "").trim();

  if (!agents.selectedAgentId.value) {
    setPathBarError("No agent selected");
    return { ok: false, error: new Error("No agent selected") };
  }

  if (!rawPath) {
    setPathBarError("Path is required");
    return { ok: false, error: new Error("Path is required") };
  }

  if (!isAbsolutePath(rawPath)) {
    setPathBarError("Only absolute paths are supported");
    return { ok: false, error: new Error("Only absolute paths are supported") };
  }

  const targetPath = normalizeUnixPath(rawPath);
  if (targetPath === files.currentPath.value) {
    exitPathBarEditMode();
    return { ok: true };
  }

  state.submitting = true;
  state.error = "";
  const result = await navigateToPath(targetPath, { showError: false });

  if (!result.ok) {
    state.submitting = false;
    setPathBarError(result.error?.message || "Path not accessible");
    return result;
  }

  return result;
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
  const nextPath = files.parentPath.value || (files.currentPath.value ? parentPath(files.currentPath.value) : "");
  if (!nextPath) {
    return { ok: false, error: new Error("No current path") };
  }

  return navigateToPath(nextPath);
}

async function initialize() {
  await agents.loadAgents();
  await resolveInitialNavigation();
}

export function useNavigationStore() {
  return {
    state: readonly(state),
    ...toRefs(state),
    currentRoot: computed(() =>
      findMatchingRoot(
        files.currentPath.value,
        agents.selectedAgent.value?.root_dirs ?? [],
      ),
    ),
    breadcrumbs: computed(() =>
      buildBreadcrumbs(
        files.currentPath.value,
        findMatchingRoot(files.currentPath.value, agents.selectedAgent.value?.root_dirs ?? []),
      ),
    ),
    initialize,
    installHistoryListener,
    uninstallHistoryListener,
    navigateToAgent,
    navigateToPath,
    openParentDirectory,
    restoreNavigationFromHistory,
    readNavigationStateFromUrl,
    buildNavigationUrl,
    writeNavigationHistory,
    enterPathBarEditMode,
    exitPathBarEditMode,
    submitPathBarDraft,
    copyCurrentPath,
  };
}
