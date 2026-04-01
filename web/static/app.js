const state = {
  auth: {
    enabled: false,
    authenticated: false,
    token: "",
    user: null,
    loading: true,
    error: "",
  },
  agents: [],
  selectedAgentId: null,
  currentPath: "",
  currentEntries: [],
  filterQuery: "",
  showHidden: false,
  selectedPaths: [],
  sortKey: "name",
  sortDir: "asc",
  directoryCache: new Map(),
  directoryExpanded: new Set(),
  agentViews: new Map(),
  tasks: new Map(),
  taskOrder: [],
  preview: {
    entry: null,
    loading: false,
    kind: null,
    text: "",
    url: null,
    error: "",
  },
  pathBar: {
    mode: "display",
    draftPath: "",
    lastCommittedPath: "",
    error: "",
    isComposing: false,
    submitting: false,
  },
  previewPanelVisible: true,
  sidebarSections: {
    agents: true,
    treeView: true,
    tasks: false,
  },
  modalOpen: false,
  contextMenuOpen: false,
  socket: null,
  socketAwaitingAuth: false,
  socketReconnectTimer: null,
};

const nodes = {
  authScreen: document.querySelector("#authScreen"),
  loginForm: document.querySelector("#loginForm"),
  loginUsername: document.querySelector("#loginUsername"),
  loginPassword: document.querySelector("#loginPassword"),
  loginSubmitBtn: document.querySelector("#loginSubmitBtn"),
  loginStatus: document.querySelector("#loginStatus"),
  appShell: document.querySelector("#appShell"),
  sessionPanel: document.querySelector("#sessionPanel"),
  sessionLabel: document.querySelector("#sessionLabel"),
  sessionValue: document.querySelector("#sessionValue"),
  logoutBtn: document.querySelector("#logoutBtn"),
  agentList: document.querySelector("#agentList"),
  agentCount: document.querySelector("#agentCount"),
  treeViewStatus: document.querySelector("#treeViewStatus"),
  treeView: document.querySelector("#treeView"),
  agentsSection: document.querySelector("#agentsSection"),
  agentsHeader: document.querySelector("#agentsHeader"),
  treeViewSection: document.querySelector("#treeViewSection"),
  treeViewHeader: document.querySelector("#treeViewHeader"),
  workspace: document.querySelector("#workspace"),
  workspaceGrid: document.querySelector("#workspaceGrid"),
  previewPane: document.querySelector("#previewPane"),
  taskPanel: document.querySelector("#taskPanel"),
  taskPanelHeader: document.querySelector("#taskPanelHeader"),
  pathBar: document.querySelector("#pathBar"),
  pathBarBody: document.querySelector("#pathBarBody"),
  pathBarEditBtn: document.querySelector("#pathBarEditBtn"),
  pathBarCopyBtn: document.querySelector("#pathBarCopyBtn"),
  pathBarError: document.querySelector("#pathBarError"),
  filterInput: document.querySelector("#filterInput"),
  refreshAgentsBtn: document.querySelector("#refreshAgentsBtn"),
  refreshCurrentBtn: document.querySelector("#refreshCurrentBtn"),
  fileTableBody: document.querySelector("#fileTableBody"),
  fileCountMeta: document.querySelector("#fileCountMeta"),
  selectAllToggle: document.querySelector("#selectAllToggle"),
  previewMeta: document.querySelector("#previewMeta"),
  previewBody: document.querySelector("#previewBody"),
  taskList: document.querySelector("#taskList"),
  taskCountMeta: document.querySelector("#taskCountMeta"),
  uploadInput: document.querySelector("#uploadInput"),
  uploadBtn: document.querySelector("#uploadBtn"),
  previewBtn: document.querySelector("#previewBtn"),
  previewPaneToggleBtn: document.querySelector("#previewPaneToggleBtn"),
  hashBtn: document.querySelector("#hashBtn"),
  downloadBtn: document.querySelector("#downloadBtn"),
  upBtn: document.querySelector("#upBtn"),
  mkdirBtn: document.querySelector("#mkdirBtn"),
  renameBtn: document.querySelector("#renameBtn"),
  moveBtn: document.querySelector("#moveBtn"),
  deleteBtn: document.querySelector("#deleteBtn"),
  zipBtn: document.querySelector("#zipBtn"),
  unzipBtn: document.querySelector("#unzipBtn"),
  showHiddenBtn: document.querySelector("#showHiddenBtn"),
  toastStack: document.querySelector("#toastStack"),
  contextMenu: document.querySelector("#contextMenu"),
  modalRoot: document.querySelector("#modalRoot"),
  floatingTooltip: document.querySelector("#floatingTooltip"),
};

const PREVIEWABLE_TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "log",
  "rs",
  "toml",
  "json",
  "jsonc",
  "yaml",
  "yml",
  "xml",
  "ini",
  "conf",
  "cfg",
  "env",
  "properties",
  "c",
  "h",
  "cpp",
  "hpp",
  "cc",
  "java",
  "kt",
  "go",
  "py",
  "js",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "jsx",
  "php",
  "rb",
  "swift",
  "scala",
  "sh",
  "bash",
  "zsh",
  "ps1",
  "html",
  "htm",
  "css",
  "scss",
  "sass",
  "less",
  "svg",
]);
const PREVIEWABLE_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "bmp", "webp", "svg"]);
const CODE_FILE_EXTENSIONS = new Set([
  "rs",
  "js",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "jsx",
  "py",
  "go",
  "java",
  "kt",
  "c",
  "cc",
  "cpp",
  "h",
  "hpp",
  "php",
  "rb",
  "swift",
  "scala",
  "sh",
  "bash",
  "zsh",
  "ps1",
]);
const TEXT_FILE_EXTENSIONS = new Set([
  "txt",
  "md",
  "log",
  "json",
  "jsonc",
  "yaml",
  "yml",
  "xml",
  "ini",
  "conf",
  "cfg",
  "env",
  "properties",
  "csv",
]);
const ARCHIVE_FILE_EXTENSIONS = new Set(["zip", "tar", "gz", "tgz", "bz2", "xz", "7z", "rar"]);
const AUDIO_FILE_EXTENSIONS = new Set(["mp3", "wav", "flac", "aac", "m4a", "ogg"]);
const VIDEO_FILE_EXTENSIONS = new Set(["mp4", "mov", "mkv", "avi", "webm"]);
const DOCUMENT_FILE_EXTENSIONS = new Set(["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "odt", "ods", "odp"]);

const NAVIGATION_HISTORY_PUSH = "push";
const NAVIGATION_HISTORY_REPLACE = "replace";
const NAVIGATION_HISTORY_SILENT = "silent";
const AUTH_TOKEN_STORAGE_KEY = "onekey.web.jwt";
const OPEN_MODE_USERNAME = "anonymous";
const TASK_STATUS_PRIORITY = {
  running: 0,
  accepted: 1,
  failed: 2,
  completed: 3,
  cancelled: 4,
};
const TOOLTIP_GAP = 10;
const TOOLTIP_MARGIN = 8;

const tooltipState = {
  target: null,
};

bindEvents();
initializeApp();

async function initializeApp() {
  renderAuth();
  renderAll();
  await restoreAuthSession();
  if (state.auth.authenticated) {
    await enterAuthenticatedApp();
  } else {
    renderAuth();
  }
}

function bindEvents() {
  nodes.loginForm.addEventListener("submit", handleLoginSubmit);
  nodes.logoutBtn.addEventListener("click", handleLogoutClick);
  nodes.refreshAgentsBtn.addEventListener("click", () => loadAgents(true));
  nodes.refreshCurrentBtn.addEventListener("click", () => refreshCurrentDirectory());
  bindSidebarSectionHeader(nodes.agentsHeader, "agents");
  bindSidebarSectionHeader(nodes.treeViewHeader, "treeView");
  bindSidebarSectionHeader(nodes.taskPanelHeader, "tasks");
  nodes.previewPaneToggleBtn.addEventListener("click", togglePreviewPanelVisibility);
  nodes.pathBarBody.addEventListener("click", handlePathBarBodyClick);
  nodes.pathBarEditBtn.addEventListener("click", () => enterPathBarEditMode());
  nodes.pathBarCopyBtn.addEventListener("click", copyCurrentPath);
  nodes.filterInput.addEventListener("input", (event) => {
    state.filterQuery = event.target.value.trim().toLowerCase();
    renderTable();
    renderSelectionSummary();
  });
  nodes.selectAllToggle.addEventListener("change", (event) => {
    if (event.target.checked) {
      state.selectedPaths = getVisibleEntries().map((entry) => entry.path);
    } else {
      state.selectedPaths = [];
    }
    syncPreviewSelection();
    renderTable();
    renderSelectionSummary();
    renderToolbarState();
    renderPreview();
  });
  nodes.uploadBtn.addEventListener("click", () => {
    if (!state.selectedAgentId) return;
    nodes.uploadInput.click();
  });
  nodes.uploadInput.addEventListener("change", handleUploadPick);
  nodes.previewBtn.addEventListener("click", () => {
    const entry = getSingleSelectedEntry();
    if (entry) {
      openPreview(entry);
    }
  });
  nodes.hashBtn.addEventListener("click", () => {
    const entry = getSingleSelectedEntry();
    if (entry) {
      openHashDialog(entry);
    }
  });
  nodes.downloadBtn.addEventListener("click", downloadSelection);
  nodes.upBtn.addEventListener("click", openParentDirectory);
  nodes.mkdirBtn.addEventListener("click", openMkdirDialog);
  nodes.renameBtn.addEventListener("click", openRenameDialog);
  nodes.moveBtn.addEventListener("click", openMoveDialog);
  nodes.deleteBtn.addEventListener("click", openDeleteDialog);
  nodes.zipBtn.addEventListener("click", openZipDialog);
  nodes.unzipBtn.addEventListener("click", openUnzipDialog);
  nodes.showHiddenBtn.addEventListener("click", toggleHiddenEntries);

  document.addEventListener("click", (event) => {
    if (!nodes.contextMenu.contains(event.target)) {
      hideContextMenu();
    }
  });
  document.addEventListener("mouseover", handleTooltipMouseOver);
  document.addEventListener("mouseout", handleTooltipMouseOut);
  document.addEventListener("focusin", handleTooltipFocusIn);
  document.addEventListener("focusout", handleTooltipFocusOut);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.modalOpen) {
      closeDialog();
      return;
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "l" && !state.modalOpen) {
      event.preventDefault();
      enterPathBarEditMode();
    }
  });

  document.querySelectorAll(".file-table thead th[data-sort-key]").forEach((header) => {
    header.addEventListener("click", () => {
      const nextKey = header.dataset.sortKey;
      if (state.sortKey === nextKey) {
        state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
      } else {
        state.sortKey = nextKey;
        state.sortDir = "asc";
      }
      renderTable();
    });
  });

  window.addEventListener("beforeunload", cleanupPreviewAsset);
  window.addEventListener("popstate", handlePopState);
  window.addEventListener("resize", syncFloatingTooltipPosition);
  window.addEventListener("scroll", syncFloatingTooltipPosition, true);
}

async function restoreAuthSession() {
  state.auth.loading = true;
  state.auth.error = "";
  renderAuth();

  const storedToken = sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || "";
  if (storedToken) {
    state.auth.token = storedToken;
    try {
      const user = await api("/api/auth/me", {}, { suppressAuthRedirect: true });
      applyAuthenticatedSession({
        token: storedToken,
        user,
        enabled: true,
      });
      state.auth.loading = false;
      renderAuth();
      return;
    } catch {
      clearAuthSession({ preserveError: true });
    }
  }

  try {
    const user = await api("/api/auth/me", {}, { injectAuth: false, suppressAuthRedirect: true });
    applyAuthenticatedSession({
      token: "",
      user,
      enabled: user?.username !== OPEN_MODE_USERNAME,
    });
  } catch {
    clearAuthSession({ preserveError: true });
    state.auth.enabled = true;
  } finally {
    state.auth.loading = false;
    renderAuth();
  }
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const username = nodes.loginUsername.value.trim();
  const password = nodes.loginPassword.value;
  if (!username || !password) {
    state.auth.error = "Username and password are required";
    renderAuth();
    return;
  }

  nodes.loginSubmitBtn.disabled = true;
  state.auth.error = "";
  renderAuth();
  try {
    const basic = btoa(`${username}:${password}`);
    const response = await api(
      "/api/auth/login",
      {
        method: "POST",
        headers: {
          authorization: `Basic ${basic}`,
        },
      },
      {
        injectAuth: false,
        suppressAuthRedirect: true,
      }
    );
    applyAuthenticatedSession({
      token: response.token,
      user: response.user,
      enabled: true,
    });
    nodes.loginPassword.value = "";
    await enterAuthenticatedApp();
  } catch (error) {
    state.auth.error = error.message || "Login failed";
  } finally {
    nodes.loginSubmitBtn.disabled = false;
    renderAuth();
  }
}

async function handleLogoutClick() {
  if (!state.auth.enabled) {
    return;
  }
  try {
    await api(
      "/api/auth/logout",
      { method: "POST" },
      { suppressAuthRedirect: true }
    );
  } catch {
    // Keep logout local even if the server session is already gone.
  }
  disconnectEvents();
  clearAuthSession();
  renderAuth();
}

async function enterAuthenticatedApp() {
  renderAuth();
  renderAll();
  await loadAgents();
  await refreshTaskList();
  connectEvents();
}

function applyAuthenticatedSession({ token, user, enabled }) {
  state.auth.enabled = Boolean(enabled);
  state.auth.authenticated = true;
  state.auth.token = token || "";
  state.auth.user = user || null;
  state.auth.error = "";
  if (token) {
    sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } else {
    sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  }
}

function clearAuthSession(options = {}) {
  const { preserveError = false } = options;
  sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  state.auth.authenticated = false;
  state.auth.token = "";
  state.auth.user = null;
  if (!preserveError) {
    state.auth.error = "";
  }
}

function renderAuth() {
  const showAuthScreen = state.auth.loading || (state.auth.enabled && !state.auth.authenticated);
  nodes.authScreen.classList.toggle("hidden", !showAuthScreen);
  nodes.appShell.classList.toggle("hidden", showAuthScreen);
  nodes.loginSubmitBtn.disabled = state.auth.loading;
  nodes.loginUsername.disabled = state.auth.loading;
  nodes.loginPassword.disabled = state.auth.loading;

  if (state.auth.loading) {
    setLoginStatus("Checking session...", false);
  } else if (state.auth.error) {
    setLoginStatus(state.auth.error, true);
  } else {
    setLoginStatus("", false);
  }

  const showSessionPanel = state.auth.authenticated;
  nodes.sessionPanel.classList.toggle("hidden", !showSessionPanel);
  if (showSessionPanel) {
    if (state.auth.enabled) {
      nodes.sessionLabel.textContent = "Signed in";
      nodes.sessionValue.textContent = state.auth.user?.username || "unknown";
      nodes.logoutBtn.classList.remove("hidden");
    } else {
      nodes.sessionLabel.textContent = "Open mode";
      nodes.sessionValue.textContent = "Authentication disabled";
      nodes.logoutBtn.classList.add("hidden");
    }
  }
}

function setLoginStatus(message, isError = true) {
  nodes.loginStatus.textContent = message;
  nodes.loginStatus.classList.toggle("hidden", !message);
  nodes.loginStatus.classList.toggle("error", Boolean(message) && isError);
}

function disconnectEvents() {
  state.socketAwaitingAuth = false;
  if (state.socketReconnectTimer) {
    window.clearTimeout(state.socketReconnectTimer);
    state.socketReconnectTimer = null;
  }
  if (state.socket) {
    const socket = state.socket;
    state.socket = null;
    socket.close();
  }
}

function handleAuthFailure(message) {
  disconnectEvents();
  clearAuthSession();
  state.auth.error = message || "Session expired";
  renderAuth();
}

async function fetchWithAuth(path, options = {}, settings = {}) {
  const { injectAuth = true, suppressAuthRedirect = false } = settings;
  const headers = new Headers(options.headers || {});
  if (injectAuth && state.auth.token) {
    headers.set("authorization", `Bearer ${state.auth.token}`);
  }
  const response = await fetch(path, {
    ...options,
    headers,
  });
  if (response.status === 401 && state.auth.enabled && !suppressAuthRedirect) {
    handleAuthFailure("Session expired. Please sign in again.");
  }
  return response;
}

async function api(path, options = {}, settings = {}) {
  const response = await fetchWithAuth(path, options, settings);
  if (!response.ok) {
    const error = await safeJson(response);
    throw new Error(error?.message || `${response.status} ${response.statusText}`);
  }
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return response.json();
  }
  return response.text();
}

async function safeJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function loadAgents(preserveSelection = false) {
  try {
    state.agents = await api("/api/agents");
    nodes.agentCount.textContent = formatAgentCount(state.agents.length);
    if (state.agents.length === 0) {
      state.selectedAgentId = null;
      state.currentPath = "";
      state.currentEntries = [];
      state.selectedPaths = [];
      resetPathBarState();
      cleanupPreviewAsset();
      state.preview = createEmptyPreviewState();
      renderAll();
      return;
    }

    if (!preserveSelection || !state.selectedAgentId) {
      await resolveInitialNavigation();
      return;
    }

    if (!state.agents.some((agent) => agent.agent_id === state.selectedAgentId)) {
      const next = state.agents[0]?.agent_id || null;
      if (next) {
        pushToast(`Agent not available: ${state.selectedAgentId}`, "error");
        await restoreNavigationFromHistory(
          {
            agentId: next,
            path: "",
          },
          {
            history: NAVIGATION_HISTORY_REPLACE,
            showError: false,
          }
        );
        return;
      }
    }

    renderAgents();
    renderTreeView();
    renderTopbar();
  } catch (error) {
    pushToast(`Load agents failed: ${error.message}`, "error");
  }
}

async function selectAgent(agentId, options = {}) {
  const { history = NAVIGATION_HISTORY_PUSH, targetPath = null, showError = true, fallbackToRoot = true } = options;
  state.selectedAgentId = agentId;
  state.currentPath = "";
  state.currentEntries = [];
  state.selectedPaths = [];
  state.filterQuery = "";
  resetPathBarState();
  const agentView = getOrCreateAgentView(agentId);
  state.directoryCache = agentView.directoryCache;
  state.directoryExpanded = agentView.directoryExpanded;
  nodes.filterInput.value = "";
  cleanupPreviewAsset();
  state.preview = createEmptyPreviewState();
  const agent = getSelectedAgent();
  if (!agent) {
    if (showError) {
      pushToast(`Agent not available: ${agentId}`, "error");
    }
    renderAll();
    return { ok: false, error: new Error(`Agent not available: ${agentId}`) };
  }
  const rootPath = agent?.root_dirs?.[0] || "/";
  const desiredPath = targetPath || agentView.currentPath || rootPath;
  let result = await openPath(desiredPath, {
    focusTree: true,
    history: NAVIGATION_HISTORY_SILENT,
    showError: false,
  });
  if (!result.ok && fallbackToRoot && desiredPath !== rootPath) {
    result = await openPath(rootPath, {
      focusTree: true,
      history: NAVIGATION_HISTORY_SILENT,
      showError: false,
    });
  }
  if (result.ok && history !== NAVIGATION_HISTORY_SILENT) {
    writeNavigationHistory(
      {
        agentId: state.selectedAgentId,
        path: state.currentPath,
      },
      history
    );
  } else if (!result.ok && showError && result.error) {
    pushToast(`Open path failed: ${result.error.message}`, "error");
  }
  renderAgents();
  return result;
}

async function openPath(path, options = {}) {
  const { focusTree = false, history = NAVIGATION_HISTORY_PUSH, showError = true } = options;
  if (!state.selectedAgentId || !path) {
    return { ok: false, error: new Error("path missing") };
  }
  try {
    const data = await api(
      `/api/agents/${state.selectedAgentId}/files?path=${encodeURIComponent(path)}`
    );
    state.currentPath = data.path;
    state.pathBar.mode = "display";
    state.pathBar.draftPath = data.path;
    state.pathBar.lastCommittedPath = data.path;
    state.pathBar.error = "";
    state.pathBar.submitting = false;
    state.pathBar.isComposing = false;
    getOrCreateAgentView(state.selectedAgentId).currentPath = data.path;
    state.currentEntries = data.entries || [];
    state.selectedPaths = [];
    cleanupPreviewAsset();
    state.preview = createEmptyPreviewState();
    await ensureTreePath(data.path);
    if (history !== NAVIGATION_HISTORY_SILENT) {
      writeNavigationHistory(
        {
          agentId: state.selectedAgentId,
          path: data.path,
        },
        history
      );
    }
    renderAll();
    if (focusTree) {
      renderTreeView();
    }
    return { ok: true, data };
  } catch (error) {
    if (showError) {
      pushToast(`Open path failed: ${error.message}`, "error");
    }
    return { ok: false, error };
  }
}

async function refreshCurrentDirectory() {
  if (state.currentPath) {
    await openPath(state.currentPath, { history: NAVIGATION_HISTORY_SILENT });
  } else if (state.selectedAgentId) {
    await selectAgent(state.selectedAgentId, { history: NAVIGATION_HISTORY_SILENT });
  } else {
    await loadAgents(true);
  }
}

async function ensureTreePath(path) {
  const agent = getSelectedAgent();
  if (!agent) return;
  const root = findMatchingRoot(path, agent.root_dirs);
  if (!root) return;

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

async function ensureDirectoryLoaded(path) {
  if (state.directoryCache.has(path) || !state.selectedAgentId) {
    return;
  }

  setTreeViewStatus("Loading...");
  try {
    const data = await api(
      `/api/agents/${state.selectedAgentId}/files?path=${encodeURIComponent(path)}`
    );
    state.directoryCache.set(path, data.entries || []);
  } catch (error) {
    pushToast(`Load tree view failed: ${error.message}`, "error");
  } finally {
    setTreeViewStatus("");
  }
}

function formatAgentCount(count) {
  return `${count} online`;
}

function setTreeViewStatus(text) {
  nodes.treeViewStatus.textContent = text;
  nodes.treeViewStatus.classList.toggle("hidden", !text);
}

function renderAll() {
  renderSidebarSections();
  renderAgents();
  renderTreeView();
  renderTopbar();
  renderHiddenToggle();
  renderTable();
  renderSelectionSummary();
  renderToolbarState();
  renderPreviewPaneVisibility();
  renderPreview();
  renderTasks();
}

function renderSidebarSections() {
  renderSidebarSection(
    nodes.agentsSection,
    nodes.agentsHeader,
    state.sidebarSections.agents,
    "agents panel"
  );
  renderSidebarSection(
    nodes.treeViewSection,
    nodes.treeViewHeader,
    state.sidebarSections.treeView,
    "tree view panel"
  );
  renderSidebarSection(
    nodes.taskPanel,
    nodes.taskPanelHeader,
    state.sidebarSections.tasks,
    "tasks panel"
  );
  nodes.workspace.classList.toggle("is-task-panel-collapsed", !state.sidebarSections.tasks);
}

function renderSidebarSection(sectionNode, headerNode, expanded, label) {
  sectionNode.classList.toggle("is-collapsed", !expanded);
  headerNode.setAttribute("aria-expanded", expanded ? "true" : "false");
  headerNode.setAttribute("aria-label", `${expanded ? "Collapse" : "Expand"} ${label}`);
  syncFloatingTooltip();
}

function toggleSidebarSection(sectionKey) {
  state.sidebarSections[sectionKey] = !state.sidebarSections[sectionKey];
  renderSidebarSections();
}

function bindSidebarSectionHeader(headerNode, sectionKey) {
  headerNode.addEventListener("click", (event) => {
    if (event.target.closest("button")) {
      return;
    }
    toggleSidebarSection(sectionKey);
  });
  headerNode.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }
    event.preventDefault();
    toggleSidebarSection(sectionKey);
  });
}

function renderAgents() {
  nodes.agentList.innerHTML = "";
  if (state.agents.length === 0) {
    const empty = document.createElement("li");
    empty.className = "muted";
    empty.textContent = "No agent connected.";
    nodes.agentList.appendChild(empty);
    return;
  }

  for (const agent of state.agents) {
    const item = document.createElement("li");
    item.className = `agent-item ${agent.agent_id === state.selectedAgentId ? "active" : ""} ${agent.status === "offline" ? "offline" : ""}`;
    item.addEventListener("click", () => navigateToAgent(agent.agent_id));

    const title = document.createElement("div");
    title.className = "agent-title";
    title.textContent = agent.display_name;
    const subtitle = document.createElement("div");
    subtitle.className = "agent-subtitle";
    subtitle.textContent = `${agent.agent_id} • ${agent.status}`;

    item.append(title, subtitle);
    nodes.agentList.appendChild(item);
  }
}

function renderTreeView() {
  nodes.treeView.innerHTML = "";
  const agent = getSelectedAgent();
  if (!agent) {
    const empty = document.createElement("div");
    empty.className = "muted";
    empty.textContent = "Select an agent to browse its roots.";
    nodes.treeView.appendChild(empty);
    return;
  }

  const list = document.createElement("ul");
  list.className = "tree-list";
  for (const root of agent.root_dirs || []) {
    list.appendChild(renderTreeNode(root, root));
  }
  nodes.treeView.appendChild(list);
}

function renderTreeNode(path, label) {
  const item = document.createElement("li");
  item.className = "tree-node";

  const row = document.createElement("div");
  row.className = "tree-row";

  const isExpanded = state.directoryExpanded.has(path);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = `tree-toggle ${isExpanded ? "is-expanded" : ""}`;
  toggle.setAttribute("aria-label", `${isExpanded ? "Collapse" : "Expand"} ${displayPathLabel(label, path)}`);
  toggle.setAttribute("aria-expanded", isExpanded ? "true" : "false");
  toggle.appendChild(renderGlyphIcon("icon-chevron", "tree-toggle-icon"));
  toggle.addEventListener("click", async (event) => {
    event.stopPropagation();
    if (state.directoryExpanded.has(path)) {
      state.directoryExpanded.delete(path);
      renderTreeView();
      return;
    }
    state.directoryExpanded.add(path);
    await ensureDirectoryLoaded(path);
    renderTreeView();
  });

  const button = document.createElement("button");
  button.type = "button";
  button.className = `tree-label ${state.currentPath === path ? "active" : ""}`;
  button.title = path;
  button.appendChild(renderTreeFolderBadge());

  const text = document.createElement("span");
  text.className = "tree-label-text";
  text.textContent = displayPathLabel(label, path);
  button.appendChild(text);
  button.addEventListener("click", () => navigateToPath(path));

  row.append(toggle, button);
  item.appendChild(row);

  if (isExpanded) {
    const children = getVisibleDirectoryEntries(state.directoryCache.get(path) || []);
    if (children.length > 0) {
      const childList = document.createElement("ul");
      childList.className = "tree-list tree-children";
      for (const child of children.sort((a, b) => a.name.localeCompare(b.name))) {
        childList.appendChild(renderTreeNode(child.path, child.name));
      }
      item.appendChild(childList);
    }
  }

  return item;
}

function renderTopbar() {
  renderPathBar();
}

function renderHiddenToggle() {
  nodes.showHiddenBtn.classList.toggle("is-active", state.showHidden);
  nodes.showHiddenBtn.setAttribute("aria-pressed", state.showHidden ? "true" : "false");
  nodes.showHiddenBtn.setAttribute("aria-label", state.showHidden ? "Hide Hidden" : "Show Hidden");
  nodes.showHiddenBtn.setAttribute("data-tooltip", state.showHidden ? "Hide Hidden" : "Show Hidden");
  syncFloatingTooltip();
}

function renderPathBar() {
  nodes.pathBarBody.innerHTML = "";
  const isEditing = state.pathBar.mode === "edit";
  nodes.pathBar.classList.toggle("is-editing", isEditing);
  nodes.pathBar.classList.toggle("is-submitting", state.pathBar.submitting);
  nodes.pathBarCopyBtn.disabled = !getPathBarText();
  nodes.pathBarEditBtn.disabled = !state.selectedAgentId || state.pathBar.submitting;

  if (isEditing) {
    renderPathBarEdit();
  } else {
    renderPathBarDisplay();
  }
  syncPathBarErrorUi();
}

function renderPathBarDisplay() {
  if (!state.currentPath) {
    const placeholder = document.createElement("span");
    placeholder.className = "pathbar-placeholder";
    placeholder.textContent = state.selectedAgentId ? "Click to enter a path" : "Select an agent to browse";
    nodes.pathBarBody.appendChild(placeholder);
    return;
  }

  const agent = getSelectedAgent();
  const root = findMatchingRoot(state.currentPath, agent?.root_dirs || []);
  const crumbs = buildBreadcrumbs(state.currentPath, root);
  const track = document.createElement("div");
  track.className = "pathbar-track";

  crumbs.forEach((crumb, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "breadcrumb";
    const isCurrent = index === crumbs.length - 1;
    if (isCurrent) {
      const current = document.createElement("span");
      current.className = "breadcrumb-current";
      current.textContent = crumb.label;
      current.setAttribute("aria-current", "page");
      wrapper.appendChild(current);
    } else {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "breadcrumb-button";
      button.textContent = crumb.label;
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        navigateToPath(crumb.path);
      });
      wrapper.appendChild(button);
    }
    if (!isCurrent) {
      const divider = document.createElement("span");
      divider.className = "muted";
      divider.textContent = "›";
      wrapper.appendChild(divider);
    }
    track.appendChild(wrapper);
  });

  nodes.pathBarBody.appendChild(track);
}

function renderPathBarEdit() {
  const input = document.createElement("input");
  input.type = "text";
  input.className = "pathbar-input";
  input.value = state.pathBar.draftPath;
  input.placeholder = "Enter an absolute path";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.disabled = state.pathBar.submitting;
  input.setAttribute("aria-label", "Current path");
  input.setAttribute("aria-describedby", "pathBarError");
  input.addEventListener("input", handlePathBarInput);
  input.addEventListener("keydown", handlePathBarKeydown);
  input.addEventListener("compositionstart", () => {
    state.pathBar.isComposing = true;
  });
  input.addEventListener("compositionend", () => {
    state.pathBar.isComposing = false;
  });
  input.addEventListener("blur", handlePathBarBlur);
  nodes.pathBarBody.appendChild(input);
  focusPathBarInput();
}

function handlePathBarBodyClick(event) {
  if (state.pathBar.mode === "edit" || state.pathBar.submitting) {
    return;
  }
  if (event.target.closest(".breadcrumb-button")) {
    return;
  }
  enterPathBarEditMode();
}

function handlePathBarInput(event) {
  state.pathBar.draftPath = event.target.value;
  if (state.pathBar.error) {
    state.pathBar.error = "";
    syncPathBarErrorUi();
  }
}

function handlePathBarKeydown(event) {
  if (event.key === "Enter") {
    event.preventDefault();
    if (!state.pathBar.isComposing) {
      handlePathBarSubmit();
    }
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    exitPathBarEditMode();
  }
}

function handlePathBarBlur() {
  window.setTimeout(() => {
    if (state.pathBar.mode !== "edit" || state.pathBar.submitting) {
      return;
    }
    if (nodes.pathBar.contains(document.activeElement)) {
      return;
    }
    exitPathBarEditMode();
  }, 0);
}

function enterPathBarEditMode() {
  if (!state.selectedAgentId) {
    return;
  }
  if (state.pathBar.mode === "edit") {
    focusPathBarInput();
    return;
  }

  const agent = getSelectedAgent();
  state.pathBar.mode = "edit";
  state.pathBar.submitting = false;
  state.pathBar.isComposing = false;
  state.pathBar.error = "";
  state.pathBar.draftPath = state.currentPath || state.pathBar.lastCommittedPath || agent?.root_dirs?.[0] || "/";
  renderTopbar();
}

function exitPathBarEditMode() {
  state.pathBar.mode = "display";
  state.pathBar.submitting = false;
  state.pathBar.isComposing = false;
  state.pathBar.error = "";
  state.pathBar.draftPath = state.currentPath || state.pathBar.lastCommittedPath || "";
  renderTopbar();
}

async function handlePathBarSubmit() {
  const rawPath = String(state.pathBar.draftPath || "").trim();
  if (!state.selectedAgentId) {
    setPathBarError("No agent selected");
    return;
  }
  if (!rawPath) {
    setPathBarError("Path is required");
    return;
  }
  if (!isAbsolutePath(rawPath)) {
    setPathBarError("Only absolute paths are supported");
    return;
  }

  const targetPath = normalizeUnixPath(rawPath);
  clearPathBarError();
  if (targetPath === state.currentPath) {
    exitPathBarEditMode();
    return;
  }

  state.pathBar.submitting = true;
  renderTopbar();
  const result = await navigateToPath(targetPath, { showError: false });
  if (!result.ok) {
    state.pathBar.submitting = false;
    setPathBarError(result.error?.message || "Path not accessible");
    focusPathBarInput();
  }
}

function setPathBarError(message) {
  state.pathBar.error = message;
  renderTopbar();
}

function clearPathBarError() {
  if (!state.pathBar.error) {
    return;
  }
  state.pathBar.error = "";
  renderTopbar();
}

function syncPathBarErrorUi() {
  nodes.pathBar.classList.toggle("has-error", Boolean(state.pathBar.error));
  if (state.pathBar.error) {
    nodes.pathBarError.textContent = state.pathBar.error;
    nodes.pathBarError.classList.remove("hidden");
  } else {
    nodes.pathBarError.textContent = "";
    nodes.pathBarError.classList.add("hidden");
  }
}

async function copyCurrentPath(event) {
  event.stopPropagation();
  const text = getPathBarText();
  if (!text) {
    return;
  }
  if (!navigator.clipboard?.writeText) {
    pushToast("Clipboard API unavailable", "error");
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    pushToast("Path copied");
  } catch (error) {
    pushToast(`Copy failed: ${error.message}`, "error");
  }
}

function getPathBarText() {
  if (state.pathBar.mode === "edit") {
    return String(state.pathBar.draftPath || "").trim();
  }
  return state.currentPath || state.pathBar.lastCommittedPath || "";
}

function resetPathBarState() {
  state.pathBar.mode = "display";
  state.pathBar.draftPath = "";
  state.pathBar.lastCommittedPath = "";
  state.pathBar.error = "";
  state.pathBar.isComposing = false;
  state.pathBar.submitting = false;
}

function focusPathBarInput() {
  window.requestAnimationFrame(() => {
    if (state.pathBar.mode !== "edit") {
      return;
    }
    const input = nodes.pathBarBody.querySelector(".pathbar-input");
    if (!input) {
      return;
    }
    input.focus();
    input.select();
  });
}

function renderTable() {
  nodes.fileTableBody.innerHTML = "";
  const entries = getVisibleEntries();
  nodes.fileCountMeta.textContent = buildFileStatsText(entries.length, getSelectedEntries());
  nodes.selectAllToggle.checked = entries.length > 0 && entries.every((entry) => state.selectedPaths.includes(entry.path));

  if (!state.selectedAgentId) {
    nodes.fileTableBody.appendChild(createEmptyRow("Select an agent to begin browsing."));
    return;
  }

  if (state.currentEntries.length === 0) {
    nodes.fileTableBody.appendChild(createEmptyRow("This directory is empty."));
    return;
  }

  if (entries.length === 0) {
    nodes.fileTableBody.appendChild(createEmptyRow("No entries match the current filter."));
    return;
  }

  for (const entry of entries) {
    const row = document.createElement("tr");
    row.className = `file-row ${state.selectedPaths.includes(entry.path) ? "selected" : ""}`;
    row.addEventListener("click", (event) => handleRowClick(entry, event));
    row.addEventListener("dblclick", () => handleRowDoubleClick(entry));
    row.addEventListener("contextmenu", (event) => openContextMenuForEntry(entry, event));

    const checkboxCell = document.createElement("td");
    checkboxCell.className = "checkbox-col";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = state.selectedPaths.includes(entry.path);
    checkbox.addEventListener("click", (event) => event.stopPropagation());
    checkbox.addEventListener("change", () => toggleSelection(entry.path));
    checkboxCell.appendChild(checkbox);

    const nameCell = document.createElement("td");
    nameCell.appendChild(renderNameCell(entry));

    const typeCell = document.createElement("td");
    typeCell.textContent = entry.file_type;

    const sizeCell = document.createElement("td");
    sizeCell.textContent = entry.file_type === "directory" ? "—" : formatBytes(entry.size);

    const modifiedCell = document.createElement("td");
    modifiedCell.textContent = formatDate(entry.modified_at);

    row.append(checkboxCell, nameCell, typeCell, sizeCell, modifiedCell);
    nodes.fileTableBody.appendChild(row);
  }
}

function renderNameCell(entry) {
  const wrapper = document.createElement("div");
  wrapper.className = "file-name-cell";

  const badge = renderEntryIcon(getEntryIconKind(entry));

  const meta = document.createElement("div");
  meta.className = "file-name-meta";
  const name = document.createElement("strong");
  name.textContent = entry.name;
  meta.appendChild(name);

  wrapper.append(badge, meta);
  return wrapper;
}

function renderEntryIcon(kind) {
  const badge = document.createElement("span");
  badge.className = `file-badge file-badge--${kind}`;

  badge.appendChild(renderGlyphIcon(entryIconSymbolId(kind), "toolbar-icon file-badge-icon"));
  return badge;
}

function renderTreeFolderBadge() {
  const badge = renderEntryIcon("folder");
  badge.classList.add("tree-badge");
  return badge;
}

function renderGlyphIcon(symbolId, className) {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("class", className);
  icon.setAttribute("aria-hidden", "true");

  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#${symbolId}`);
  icon.appendChild(use);
  return icon;
}

function entryIconSymbolId(kind) {
  const mapping = {
    folder: "icon-file-folder",
    file: "icon-file-generic",
    code: "icon-file-code",
    text: "icon-file-text",
    archive: "icon-file-archive",
    image: "icon-file-image",
    audio: "icon-file-audio",
    video: "icon-file-video",
    document: "icon-file-document",
  };
  return mapping[kind] || mapping.file;
}

function getEntryIconKind(entry) {
  if (entry.file_type === "directory") {
    return "folder";
  }

  const extension = fileExtension(entry.name);
  if (!extension) {
    return "file";
  }
  if (CODE_FILE_EXTENSIONS.has(extension)) {
    return "code";
  }
  if (TEXT_FILE_EXTENSIONS.has(extension)) {
    return "text";
  }
  if (ARCHIVE_FILE_EXTENSIONS.has(extension)) {
    return "archive";
  }
  if (PREVIEWABLE_IMAGE_EXTENSIONS.has(extension)) {
    return "image";
  }
  if (AUDIO_FILE_EXTENSIONS.has(extension)) {
    return "audio";
  }
  if (VIDEO_FILE_EXTENSIONS.has(extension)) {
    return "video";
  }
  if (DOCUMENT_FILE_EXTENSIONS.has(extension)) {
    return "document";
  }
  return "file";
}

function renderSelectionSummary() {
  nodes.fileCountMeta.textContent = buildFileStatsText(getVisibleEntries().length, getSelectedEntries());
}

function renderToolbarState() {
  const selected = getSelectedEntries();
  const single = selected.length === 1 ? selected[0] : null;
  const fileCount = selected.filter((entry) => entry.file_type !== "directory").length;
  const dirCount = selected.filter((entry) => entry.file_type === "directory").length;

  nodes.upBtn.disabled = !state.currentPath;
  nodes.uploadBtn.disabled = !state.selectedAgentId;
  nodes.mkdirBtn.disabled = !state.selectedAgentId;
  nodes.previewBtn.disabled = !(single && isPreviewable(single));
  nodes.hashBtn.disabled = !(single && single.file_type !== "directory");
  nodes.downloadBtn.disabled = fileCount === 0 || dirCount > 0;
  nodes.renameBtn.disabled = !single;
  nodes.moveBtn.disabled = selected.length === 0;
  nodes.deleteBtn.disabled = selected.length === 0;
  nodes.zipBtn.disabled = selected.length === 0;
  nodes.unzipBtn.disabled = !(single && isZipArchive(single));
  const agent = getSelectedAgent();
  const root = findMatchingRoot(state.currentPath, agent?.root_dirs || []);
  nodes.upBtn.disabled = !state.currentPath || (!!root && state.currentPath === root);
}

function renderPreviewPaneVisibility() {
  nodes.workspaceGrid.classList.toggle("is-preview-collapsed", !state.previewPanelVisible);
  nodes.previewPane.classList.toggle("hidden", !state.previewPanelVisible);
  nodes.previewPaneToggleBtn.classList.toggle("is-active", state.previewPanelVisible);
  nodes.previewPaneToggleBtn.setAttribute("aria-pressed", state.previewPanelVisible ? "true" : "false");
  nodes.previewPaneToggleBtn.setAttribute(
    "aria-label",
    state.previewPanelVisible ? "Hide Preview Panel" : "Show Preview Panel"
  );
  nodes.previewPaneToggleBtn.setAttribute(
    "data-tooltip",
    state.previewPanelVisible ? "Hide Preview Panel" : "Show Preview Panel"
  );
  syncFloatingTooltip();
}

function togglePreviewPanelVisibility() {
  state.previewPanelVisible = !state.previewPanelVisible;
  renderPreviewPaneVisibility();
}

function renderPreview() {
  const entry = state.preview.entry || getSingleSelectedEntry();
  nodes.previewMeta.innerHTML = "";
  nodes.previewBody.innerHTML = "";

  if (!entry) {
    const placeholder = document.createElement("div");
    placeholder.className = "preview-placeholder";
    placeholder.textContent = "Select a single file to inspect details or open a lightweight preview.";
    nodes.previewBody.appendChild(placeholder);
    return;
  }

  nodes.previewMeta.appendChild(renderPreviewMeta(entry));

  if (state.preview.loading && state.preview.entry?.path === entry.path) {
    const loading = document.createElement("div");
    loading.className = "preview-placeholder";
    loading.textContent = "Loading preview…";
    nodes.previewBody.appendChild(loading);
    return;
  }

  if (state.preview.error && state.preview.entry?.path === entry.path) {
    const error = document.createElement("div");
    error.className = "preview-error";
    error.textContent = state.preview.error;
    nodes.previewBody.appendChild(error);
    return;
  }

  if (state.preview.kind === "text" && state.preview.entry?.path === entry.path) {
    const pre = document.createElement("pre");
    pre.className = "preview-text";
    pre.textContent = state.preview.text;
    nodes.previewBody.appendChild(pre);
    return;
  }

  if (state.preview.kind === "image" && state.preview.entry?.path === entry.path) {
    const img = document.createElement("img");
    img.className = "preview-image";
    img.src = state.preview.url;
    img.alt = entry.name;
    nodes.previewBody.appendChild(img);
    return;
  }

  const placeholder = document.createElement("div");
  placeholder.className = "preview-placeholder";
  placeholder.textContent = isPreviewable(entry)
    ? "Use Preview to load this file."
    : "Preview is available for text files and common image formats.";
  nodes.previewBody.appendChild(placeholder);
}

function renderPreviewMeta(entry) {
  const dl = document.createElement("dl");
  dl.className = "preview-kv";
  const fields = [
    ["Name", entry.name],
    ["Type", entry.file_type],
    ["Size", entry.file_type === "directory" ? "—" : formatBytes(entry.size)],
    ["Modified", formatDate(entry.modified_at)],
    ["Path", entry.path],
  ];
  for (const [label, value] of fields) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    dl.append(dt, dd);
  }
  return dl;
}

function renderTasks() {
  nodes.taskList.innerHTML = "";
  const tasks = Array.from(state.tasks.values())
    .sort(compareTasksForDisplay)
    .slice(0, 20);
  nodes.taskCountMeta.textContent = `${tasks.length}`;

  if (tasks.length === 0) {
    const item = document.createElement("li");
    item.className = "muted";
    item.textContent = "No active tasks in this session.";
    nodes.taskList.appendChild(item);
    return;
  }

  for (const task of tasks) {
    nodes.taskList.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const item = document.createElement("li");
  item.className = "task-item";
  const hashResult = getHashTaskResult(task);

  const topline = document.createElement("div");
  topline.className = "task-topline";
  const kind = document.createElement("div");
  kind.className = "task-kind";
  kind.textContent = humanizeTaskKind(task.kind);
  const status = document.createElement("div");
  status.className = `task-status ${String(task.status || "").toLowerCase()}`;
  status.textContent = task.status || "unknown";
  topline.append(kind, status);

  const path = document.createElement("div");
  path.className = "task-path";
  path.textContent = task.path || "No path";

  const message = document.createElement("div");
  message.className = "task-message";
  message.textContent = hashResult
    ? `${task.message || "Hash completed"} · Click to view digest`
    : task.message || `Updated ${formatDate(task.updated_at)}`;

  item.append(topline, path, message);

  if (hashResult) {
    item.tabIndex = 0;
    item.setAttribute("role", "button");
    item.addEventListener("click", () => openHashResultDialog(hashResult));
    item.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openHashResultDialog(hashResult);
      }
    });
  }

  if (task.bytesDone != null || task.bytesTotal != null) {
    const progress = document.createElement("div");
    progress.className = "task-progress";
    const bar = document.createElement("div");
    bar.className = "task-progress-bar";
    const percent = task.bytesTotal ? Math.min(100, Math.round((task.bytesDone / task.bytesTotal) * 100)) : 12;
    bar.style.width = `${percent}%`;
    progress.appendChild(bar);
    item.appendChild(progress);
  }

  return item;
}

function openContextMenuForEntry(entry, event) {
  event.preventDefault();
  if (!state.selectedPaths.includes(entry.path)) {
    state.selectedPaths = [entry.path];
    syncPreviewSelection();
    renderTable();
    renderSelectionSummary();
    renderToolbarState();
    renderPreview();
  }

  const actions = buildContextActions(entry);
  nodes.contextMenu.innerHTML = "";
  actions.forEach((action) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", () => {
      hideContextMenu();
      action.run();
    });
    nodes.contextMenu.appendChild(button);
  });

  nodes.contextMenu.style.left = `${event.clientX}px`;
  nodes.contextMenu.style.top = `${event.clientY}px`;
  nodes.contextMenu.classList.remove("hidden");
  state.contextMenuOpen = true;
}

function buildContextActions(entry) {
  const actions = [];
  if (entry.file_type === "directory") {
    actions.push({ label: "Open", run: () => navigateToPath(entry.path) });
  } else {
    if (isPreviewable(entry)) {
      actions.push({ label: "Preview", run: () => openPreview(entry) });
    }
    actions.push({ label: "Hash", run: () => openHashDialog(entry) });
    actions.push({ label: "Download", run: () => startDownload(entry) });
  }
  actions.push({ label: "Rename", run: openRenameDialog });
  actions.push({ label: "Move", run: openMoveDialog });
  actions.push({ label: "Delete", run: openDeleteDialog });
  actions.push({ label: "Zip", run: openZipDialog });
  if (isZipArchive(entry)) {
    actions.push({ label: "Unzip", run: openUnzipDialog });
  }
  return actions;
}

function hideContextMenu() {
  if (!state.contextMenuOpen) return;
  state.contextMenuOpen = false;
  nodes.contextMenu.classList.add("hidden");
}

function handleRowClick(entry, event) {
  if (event.metaKey || event.ctrlKey) {
    toggleSelection(entry.path);
    return;
  }

  state.selectedPaths = [entry.path];
  syncPreviewSelection();
  renderTable();
  renderSelectionSummary();
  renderToolbarState();
  renderPreview();
}

function handleRowDoubleClick(entry) {
  if (entry.file_type === "directory") {
    navigateToPath(entry.path);
    return;
  }

  if (isPreviewable(entry)) {
    openPreview(entry);
  } else {
    startDownload(entry);
  }
}

function toggleSelection(path) {
  const next = new Set(state.selectedPaths);
  if (next.has(path)) {
    next.delete(path);
  } else {
    next.add(path);
  }
  state.selectedPaths = Array.from(next);
  syncPreviewSelection();
  renderTable();
  renderSelectionSummary();
  renderToolbarState();
  renderPreview();
}

function syncPreviewSelection() {
  const single = getSingleSelectedEntry();
  if (!single || state.preview.entry?.path !== single.path) {
    cleanupPreviewAsset();
    state.preview = createEmptyPreviewState(single);
  }
}

function toggleHiddenEntries() {
  state.showHidden = !state.showHidden;
  state.selectedPaths = state.selectedPaths.filter((path) =>
    getVisibleEntries().some((entry) => entry.path === path)
  );
  syncPreviewSelection();
  renderAll();
}

function createEmptyRow(text) {
  const row = document.createElement("tr");
  row.className = "empty-row";
  const cell = document.createElement("td");
  cell.colSpan = 5;
  cell.textContent = text;
  row.appendChild(cell);
  return row;
}

function getSelectedAgent() {
  return state.agents.find((agent) => agent.agent_id === state.selectedAgentId) || null;
}

function getOrCreateAgentView(agentId) {
  if (!state.agentViews.has(agentId)) {
    state.agentViews.set(agentId, {
      currentPath: "",
      directoryCache: new Map(),
      directoryExpanded: new Set(),
    });
  }
  return state.agentViews.get(agentId);
}

function navigateToAgent(agentId, options = {}) {
  return selectAgent(agentId, {
    history: NAVIGATION_HISTORY_PUSH,
    ...options,
  });
}

function navigateToPath(path, options = {}) {
  return openPath(path, {
    history: NAVIGATION_HISTORY_PUSH,
    ...options,
  });
}

function readNavigationStateFromUrl() {
  const url = new URL(window.location.href);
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

function buildNavigationUrl({ agentId, path }) {
  const url = new URL(window.location.href);
  if (agentId) {
    url.searchParams.set("agent", agentId);
  } else {
    url.searchParams.delete("agent");
  }
  if (path) {
    url.searchParams.set("path", path);
  } else {
    url.searchParams.delete("path");
  }
  const search = url.searchParams.toString();
  return `${url.pathname}${search ? `?${search}` : ""}`;
}

function writeNavigationHistory(nextState, mode) {
  if (mode === NAVIGATION_HISTORY_SILENT) {
    return;
  }
  const normalized = normalizeNavigationState(nextState);
  if (!normalized?.agentId || !normalized?.path) {
    return;
  }

  const current = normalizeNavigationState(readNavigationStateFromUrl()) || normalizeNavigationState(window.history.state);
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

function normalizeNavigationState(value) {
  if (!value) {
    return null;
  }
  const agentId = String(value.agentId || value.agent || "").trim();
  const path = String(value.path || "").trim();
  if (!agentId && !path) {
    return null;
  }
  return {
    agentId,
    path,
  };
}

async function resolveInitialNavigation() {
  const navigationState = normalizeNavigationState(readNavigationStateFromUrl());
  if (!navigationState) {
    await restoreNavigationFromHistory(
      {
        agentId: state.agents[0]?.agent_id || "",
        path: "",
      },
      {
        history: NAVIGATION_HISTORY_REPLACE,
        showError: false,
      }
    );
    return;
  }

  await restoreNavigationFromHistory(navigationState, {
    history: NAVIGATION_HISTORY_REPLACE,
    showError: true,
  });
}

async function restoreNavigationFromHistory(navigationState, options = {}) {
  const { history = NAVIGATION_HISTORY_REPLACE, showError = true } = options;
  const normalized = normalizeNavigationState(navigationState);
  const fallbackAgentId = state.agents[0]?.agent_id || "";

  if (!fallbackAgentId) {
    state.selectedAgentId = null;
    state.currentPath = "";
    state.currentEntries = [];
    state.selectedPaths = [];
    resetPathBarState();
    renderAll();
    return { ok: false, error: new Error("no agent connected") };
  }

  const targetAgentId = normalized?.agentId || fallbackAgentId;
  if (!state.agents.some((agent) => agent.agent_id === targetAgentId)) {
    if (showError && normalized?.agentId) {
      pushToast(`Agent not available: ${normalized.agentId}`, "error");
    }
    return selectAgent(fallbackAgentId, {
      history: NAVIGATION_HISTORY_REPLACE,
      showError: false,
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
    if (showError) {
      pushToast(`Path not accessible, restored to root: ${normalized.path}`, "error");
    }
    return selectAgent(targetAgentId, {
      history: NAVIGATION_HISTORY_REPLACE,
      showError: false,
    });
  }

  return selectAgent(targetAgentId, {
    history,
    showError: false,
  });
}

async function handlePopState(event) {
  hideContextMenu();
  if (state.modalOpen) {
    closeDialog();
  }
  state.pathBar.mode = "display";
  state.pathBar.error = "";
  state.pathBar.submitting = false;
  const navigationState = normalizeNavigationState(event.state) || readNavigationStateFromUrl();
  await restoreNavigationFromHistory(navigationState, {
    history: NAVIGATION_HISTORY_SILENT,
    showError: true,
  });
}

function getVisibleEntries() {
  const entries = [...state.currentEntries];
  const filteredByVisibility = entries.filter((entry) => state.showHidden || !isHiddenEntry(entry));
  const filtered = state.filterQuery
    ? filteredByVisibility.filter((entry) => entry.name.toLowerCase().includes(state.filterQuery))
    : filteredByVisibility;
  return sortEntries(filtered);
}

function getVisibleDirectoryEntries(entries) {
  return entries
    .filter((entry) => entry.file_type === "directory")
    .filter((entry) => state.showHidden || !isHiddenEntry(entry));
}

function sortEntries(entries) {
  return [...entries].sort((a, b) => {
    if (a.file_type === "directory" && b.file_type !== "directory") return -1;
    if (a.file_type !== "directory" && b.file_type === "directory") return 1;
    let comparison = 0;
    switch (state.sortKey) {
      case "size":
        comparison = (a.size || 0) - (b.size || 0);
        break;
      case "modified_at":
        comparison = compareDateValues(a.modified_at, b.modified_at);
        break;
      case "file_type":
        comparison = String(a.file_type || "").localeCompare(String(b.file_type || ""));
        break;
      default:
        comparison = a.name.localeCompare(b.name);
        break;
    }
    return state.sortDir === "asc" ? comparison : -comparison;
  });
}

function getSelectedEntries() {
  const byPath = new Map(state.currentEntries.map((entry) => [entry.path, entry]));
  return state.selectedPaths.map((path) => byPath.get(path)).filter(Boolean);
}

function getSingleSelectedEntry() {
  const selected = getSelectedEntries();
  return selected.length === 1 ? selected[0] : null;
}

function openParentDirectory() {
  if (!state.currentPath) return;
  const agent = getSelectedAgent();
  const root = findMatchingRoot(state.currentPath, agent?.root_dirs || []);
  if (root && state.currentPath === root) {
    navigateToPath(root);
    return;
  }
  const next = parentPath(state.currentPath) || state.currentPath;
  navigateToPath(next);
}

async function handleUploadPick(event) {
  const file = event.target.files?.[0];
  if (!file || !state.selectedAgentId) return;
  const defaultPath = normalizeUnixPath(`${state.currentPath}/${file.name}`);
  openDialog({
    title: "Upload file",
    description: "Choose the destination path inside the current directory context.",
    fields: [
      {
        name: "target_path",
        label: "Target path",
        value: defaultPath,
      },
    ],
    confirmLabel: "Upload",
    onConfirm: async ({ target_path }) => {
      await uploadFileToPath(file, target_path);
      nodes.uploadInput.value = "";
    },
  });
}

async function uploadFileToPath(file, targetPath) {
  pushToast(`Uploading ${file.name}…`);
  try {
    await api(
      `/api/agents/${state.selectedAgentId}/file/upload?path=${encodeURIComponent(targetPath)}`,
      { method: "POST", body: file }
    );
    pushToast(`Upload completed: ${file.name}`);
    await refreshCurrentDirectory();
  } catch (error) {
    pushToast(`Upload failed: ${error.message}`, "error");
  }
}

function openMkdirDialog() {
  if (!state.selectedAgentId) return;
  openDialog({
    title: "Create folder",
    description: "The folder will be created relative to the current directory.",
    fields: [
      {
        name: "path",
        label: "Folder path",
        value: normalizeUnixPath(`${state.currentPath}/new-folder`),
      },
    ],
    confirmLabel: "Create",
    onConfirm: async ({ path }) => {
      await postJson("mkdir", { path }, "Folder created");
    },
  });
}

function openRenameDialog() {
  const entry = getSingleSelectedEntry();
  if (!entry) return;
  openDialog({
    title: "Rename",
    description: "Rename changes the name inside the current parent directory.",
    fields: [
      {
        name: "new_name",
        label: "New name",
        value: entry.name,
      },
    ],
    confirmLabel: "Rename",
    onConfirm: async ({ new_name }) => {
      await postJson(
        "rename",
        { path: entry.path, new_name, overwrite: false },
        "Rename completed"
      );
    },
  });
}

function openMoveDialog() {
  const selected = getSelectedEntries();
  if (selected.length === 0) return;

  if (selected.length === 1) {
    const entry = selected[0];
    openDialog({
      title: "Move",
      description: "Set the new path for the selected entry.",
      fields: [
        {
          name: "dst_path",
          label: "Destination path",
          value: normalizeUnixPath(`${state.currentPath}/${entry.name}`),
        },
      ],
      confirmLabel: "Move",
      onConfirm: async ({ dst_path }) => {
        await postJson(
          "move",
          { src_path: entry.path, dst_path, overwrite: false },
          "Move completed"
        );
      },
    });
    return;
  }

  openDialog({
    title: "Move selected items",
    description: "Selected items will be moved into the destination directory while preserving their names.",
    fields: [
      {
        name: "target_dir",
        label: "Destination directory",
        value: state.currentPath,
      },
    ],
    confirmLabel: "Move items",
    onConfirm: async ({ target_dir }) => {
      for (const entry of selected) {
        await postJsonSilently("move", {
          src_path: entry.path,
          dst_path: normalizeUnixPath(`${target_dir}/${entry.name}`),
          overwrite: false,
        });
      }
      pushToast("Move completed");
      await refreshCurrentDirectory();
    },
  });
}

function openDeleteDialog() {
  const selected = getSelectedEntries();
  if (selected.length === 0) return;
  const summary = selected.length === 1 ? selected[0].name : `${selected.length} items`;
  openDialog({
    title: "Delete selection",
    description: `This will delete ${summary}. Directories are removed recursively.`,
    confirmLabel: "Delete",
    danger: true,
    onConfirm: async () => {
      for (const entry of selected) {
        await postJsonSilently("delete", {
          path: entry.path,
          recursive: entry.file_type === "directory",
        });
      }
      pushToast("Delete completed");
      await refreshCurrentDirectory();
    },
  });
}

function openZipDialog() {
  const selected = getSelectedEntries();
  if (selected.length === 0) return;
  openDialog({
    title: "Zip selection",
    description: "Create a zip archive from the currently selected files or directories.",
    fields: [
      {
        name: "target_path",
        label: "Archive path",
        value: normalizeUnixPath(`${state.currentPath}/archive.zip`),
      },
    ],
    confirmLabel: "Create archive",
    onConfirm: async ({ target_path }) => {
      await postJson(
        "zip",
        {
          task_id: "",
          source_paths: selected.map((entry) => entry.path),
          target_path,
          overwrite: true,
        },
        "Zip task started"
      );
    },
  });
}

function openUnzipDialog() {
  const entry = getSingleSelectedEntry();
  if (!entry || !isZipArchive(entry)) return;
  const baseName = entry.name.replace(/\.zip$/i, "");
  openDialog({
    title: "Unzip archive",
    description: "Extract the selected archive into a target directory.",
    fields: [
      {
        name: "target_dir",
        label: "Target directory",
        value: normalizeUnixPath(`${state.currentPath}/${baseName}`),
      },
    ],
    confirmLabel: "Extract",
    onConfirm: async ({ target_dir }) => {
      await postJson(
        "unzip",
        {
          task_id: "",
          archive_path: entry.path,
          target_dir,
          overwrite: true,
        },
        "Unzip task started"
      );
    },
  });
}

function openHashDialog(entry = null) {
  const target = entry || getSingleSelectedEntry();
  if (!target || target.file_type === "directory") return;
  openDialog({
    title: "Compute file hash",
    description: "Calculate a content hash for the selected file.",
    fields: [
      {
        name: "algorithm",
        label: "Algorithm",
        type: "select",
        value: "sha256",
        options: [
          { label: "SHA-256", value: "sha256" },
          { label: "SHA-512", value: "sha512" },
          { label: "SHA-1", value: "sha1" },
          { label: "MD5", value: "md5" },
        ],
      },
    ],
    confirmLabel: "Compute",
    onConfirm: ({ algorithm }) => {
      closeDialog();
      void startHashTask(target.path, algorithm);
    },
  });
}

async function startHashTask(path, algorithm) {
  try {
    await api(`/api/agents/${state.selectedAgentId}/file/hash`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        task_id: "",
        path,
        algorithm,
      }),
    });
    pushToast("Hash task started");
    await refreshTaskList();
  } catch (error) {
    pushToast(error.message, "error");
  }
}

async function downloadSelection() {
  const selected = getSelectedEntries().filter((entry) => entry.file_type !== "directory");
  for (const entry of selected) {
    await startDownload(entry);
  }
}

async function startDownload(entry) {
  if (!state.selectedAgentId) return;
  const taskId = `download:${Date.now()}:${entry.path}`;
  upsertTask({
    task_id: taskId,
    kind: "download",
    status: "running",
    path: entry.path,
    message: "Download started",
    updated_at: new Date().toISOString(),
    bytesDone: 0,
    bytesTotal: null,
  });

  try {
    const response = await fetchWithAuth(
      `/api/agents/${state.selectedAgentId}/file/download?path=${encodeURIComponent(entry.path)}`
    );
    if (!response.ok) {
      const error = await safeJson(response);
      throw new Error(error?.message || `${response.status} ${response.statusText}`);
    }

    const total = Number(response.headers.get("content-length")) || null;
    const reader = response.body?.getReader();
    const chunks = [];
    let loaded = 0;

    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.length;
        upsertTask({
          task_id: taskId,
          kind: "download",
          status: "running",
          path: entry.path,
          message: total ? `${Math.round((loaded / total) * 100)}% downloaded` : "Downloading…",
          updated_at: new Date().toISOString(),
          bytesDone: loaded,
          bytesTotal: total,
        });
      }
    }

    const contentType = response.headers.get("content-type") || "application/octet-stream";
    const suggestedName = getDownloadFileName(response, entry.name);
    const blob = new Blob(chunks, { type: contentType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = suggestedName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    upsertTask({
      task_id: taskId,
      kind: "download",
      status: "completed",
      path: entry.path,
      message: "Download completed",
      updated_at: new Date().toISOString(),
      bytesDone: loaded,
      bytesTotal: total,
    });
  } catch (error) {
    upsertTask({
      task_id: taskId,
      kind: "download",
      status: "failed",
      path: entry.path,
      message: error.message,
      updated_at: new Date().toISOString(),
      bytesDone: 0,
      bytesTotal: null,
    });
    pushToast(`Download failed: ${error.message}`, "error");
  }
}

async function openPreview(entry) {
  if (!isPreviewable(entry) || !state.selectedAgentId) return;

  cleanupPreviewAsset();
  state.preview = {
    entry,
    loading: true,
    kind: null,
    text: "",
    url: null,
    error: "",
  };
  renderPreview();

  try {
    const response = await fetchWithAuth(
      `/api/agents/${state.selectedAgentId}/file/content?path=${encodeURIComponent(entry.path)}`
    );
    if (!response.ok) {
      const error = await safeJson(response);
      throw new Error(error?.message || `${response.status} ${response.statusText}`);
    }

    if (isPreviewableImage(entry)) {
      const blob = await response.blob();
      state.preview = {
        entry,
        loading: false,
        kind: "image",
        text: "",
        url: URL.createObjectURL(blob),
        error: "",
      };
    } else {
      const text = await response.text();
      state.preview = {
        entry,
        loading: false,
        kind: "text",
        text,
        url: null,
        error: "",
      };
    }
  } catch (error) {
    state.preview = {
      entry,
      loading: false,
      kind: null,
      text: "",
      url: null,
      error: error.message,
    };
  }

  renderPreview();
}

function openDialog({ title, description, fields = [], confirmLabel = "Confirm", onConfirm, danger = false }) {
  state.modalOpen = true;
  nodes.modalRoot.classList.remove("hidden");
  nodes.modalRoot.innerHTML = "";
  nodes.modalRoot.onclick = handleModalBackdropClick;

  const card = document.createElement("div");
  card.className = "modal-card";
  const heading = document.createElement("h3");
  heading.textContent = title;
  card.appendChild(heading);

  if (description) {
    const desc = document.createElement("p");
    desc.textContent = description;
    card.appendChild(desc);
  }

  const form = document.createElement("form");
  form.className = "modal-form";

  for (const field of fields) {
    const wrap = document.createElement("div");
    wrap.className = "modal-field";
    const label = document.createElement("label");
    label.textContent = field.label;
    label.htmlFor = `modal-${field.name}`;
    let input;
    if (field.type === "select") {
      input = document.createElement("select");
      for (const option of field.options || []) {
        const item = document.createElement("option");
        item.value = option.value;
        item.textContent = option.label;
        if (option.value === field.value) {
          item.selected = true;
        }
        input.appendChild(item);
      }
    } else {
      input = field.multiline ? document.createElement("textarea") : document.createElement("input");
      input.type = field.type || "text";
      input.value = field.value || "";
      input.placeholder = field.placeholder || "";
    }
    input.id = `modal-${field.name}`;
    input.name = field.name;
    wrap.append(label, input);
    form.appendChild(wrap);
  }

  const actions = document.createElement("div");
  actions.className = "modal-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "ghost-button";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", closeDialog);
  const confirm = document.createElement("button");
  confirm.type = "submit";
  confirm.className = danger ? "danger-button" : "";
  confirm.textContent = confirmLabel;
  actions.append(cancel, confirm);
  form.appendChild(actions);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = {};
    for (const field of fields) {
      values[field.name] = form.elements[field.name].value.trim();
    }
    try {
      await onConfirm(values);
      closeDialog();
    } catch (error) {
      pushToast(error.message, "error");
    }
  });

  card.appendChild(form);
  nodes.modalRoot.appendChild(card);
}

function openHashResultDialog(result) {
  state.modalOpen = true;
  nodes.modalRoot.classList.remove("hidden");
  nodes.modalRoot.innerHTML = "";
  nodes.modalRoot.onclick = handleModalBackdropClick;

  const card = document.createElement("div");
  card.className = "modal-card";

  const heading = document.createElement("h3");
  heading.textContent = `${String(result.algorithm || "hash").toUpperCase()} Digest`;
  card.appendChild(heading);

  const desc = document.createElement("p");
  desc.textContent = result.path || "Hash result";
  card.appendChild(desc);

  const summary = document.createElement("dl");
  summary.className = "preview-kv";
  [
    ["Algorithm", String(result.algorithm || "").toUpperCase()],
    ["Size", formatBytes(result.size)],
  ].forEach(([label, value]) => {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    summary.append(dt, dd);
  });
  card.appendChild(summary);

  const digestWrap = document.createElement("div");
  digestWrap.className = "modal-field";
  const digestLabel = document.createElement("label");
  digestLabel.htmlFor = "hash-result-digest";
  digestLabel.textContent = "Digest";
  const digest = document.createElement("textarea");
  digest.id = "hash-result-digest";
  digest.readOnly = true;
  digest.value = result.digest || "";
  digestWrap.append(digestLabel, digest);
  card.appendChild(digestWrap);

  const actions = document.createElement("div");
  actions.className = "modal-actions";

  if (navigator.clipboard?.writeText) {
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "ghost-button";
    copy.textContent = "Copy";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(result.digest || "");
        pushToast("Hash copied");
      } catch (error) {
        pushToast(`Copy failed: ${error.message}`, "error");
      }
    });
    actions.appendChild(copy);
  }

  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Close";
  close.addEventListener("click", closeDialog);
  actions.appendChild(close);

  card.appendChild(actions);
  nodes.modalRoot.appendChild(card);
}

function closeDialog() {
  state.modalOpen = false;
  nodes.modalRoot.classList.add("hidden");
  nodes.modalRoot.innerHTML = "";
  nodes.modalRoot.onclick = null;
}

function handleModalBackdropClick(event) {
  if (event.target === nodes.modalRoot) {
    closeDialog();
  }
}

async function postJson(operation, payload, successMessage) {
  await postJsonSilently(operation, payload);
  if (successMessage) {
    pushToast(successMessage);
  }
  await refreshCurrentDirectory();
}

async function postJsonSilently(operation, payload) {
  const response = await api(`/api/agents/${state.selectedAgentId}/file/${operation}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (operation === "zip" || operation === "unzip") {
    await refreshTaskList();
  }
  return response;
}

async function refreshTaskList() {
  try {
    const response = await api("/api/tasks");
    for (const task of response.tasks || []) {
      upsertTask({
        task_id: task.task_id,
        kind: task.kind,
        status: task.status,
        path: task.path,
        message: task.message,
        result: task.result,
        updated_at: task.updated_at,
      });
    }
  } catch {
    // Ignore task refresh failures; websocket updates remain primary.
  }
}

function connectEvents() {
  if (!state.auth.authenticated) {
    return;
  }
  disconnectEvents();
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${window.location.host}/api/ws/events`);
  state.socket = socket;
  state.socketAwaitingAuth = false;
  socket.addEventListener("open", () => {
    if (state.socket !== socket) {
      return;
    }
    if (!state.auth.enabled) {
      return;
    }
    state.socketAwaitingAuth = true;
    socket.send(
      JSON.stringify({
        type: "auth",
        token: state.auth.token,
      })
    );
  });
  socket.addEventListener("message", (event) => {
    if (state.socket !== socket) {
      return;
    }
    state.socketAwaitingAuth = false;
    try {
      const data = JSON.parse(event.data);
      handleServerEvent(data);
    } catch (error) {
      pushToast(`Malformed event payload: ${error.message}`, "error");
    }
  });
  socket.addEventListener("close", () => {
    if (state.socket !== socket) {
      return;
    }
    const closedWhileAwaitingAuth = state.socketAwaitingAuth;
    state.socket = null;
    state.socketAwaitingAuth = false;
    if (!state.auth.authenticated) {
      return;
    }
    if (closedWhileAwaitingAuth && state.auth.enabled) {
      handleAuthFailure("Session expired. Please sign in again.");
      return;
    }
    state.socketReconnectTimer = window.setTimeout(() => {
      state.socketReconnectTimer = null;
      connectEvents();
    }, 1000);
  });
}

function handleServerEvent(event) {
  switch (event.kind) {
    case "agent.status.changed":
      updateAgentFromEvent(event.payload);
      break;
    case "task.seeded":
      upsertTask({
        task_id: event.payload.task_id,
        kind: event.payload.kind,
        status: event.payload.status,
        path: event.payload.path,
        message: event.payload.message,
        result: event.payload.result,
        updated_at: event.payload.updated_at,
      });
      break;
    case "task.status":
      upsertTask({
        task_id: event.payload.task_id,
        kind: event.payload.kind,
        status: event.payload.status,
        path: event.payload.path,
        message: event.payload.message,
        result: event.payload.result,
        updated_at: event.payload.updated_at,
      });
      if (event.payload.status === "completed" || event.payload.status === "failed") {
        refreshCurrentDirectory();
      }
      break;
    case "task.error":
      upsertTask({
        task_id: event.payload.task_id || `error:${Date.now()}`,
        kind: event.payload.task_id ? inferTaskKind(event.payload.task_id) : "task.error",
        status: "failed",
        path: event.payload.task_id ? findTaskPath(event.payload.task_id) : null,
        message: event.payload.error?.message || "Task failed",
        updated_at: new Date().toISOString(),
      });
      break;
    case "transfer.progress":
      upsertTask({
        task_id: event.payload.task_id,
        kind: inferTaskKind(event.payload.task_id),
        status: "running",
        path: findTaskPath(event.payload.task_id),
        message: event.payload.bytes_total
          ? `${Math.round((event.payload.bytes_done / event.payload.bytes_total) * 100)}% transferred`
          : `${formatBytes(event.payload.bytes_done)} transferred`,
        updated_at: event.payload.updated_at,
        bytesDone: event.payload.bytes_done,
        bytesTotal: event.payload.bytes_total,
      });
      break;
    default:
      break;
  }
}

function updateAgentFromEvent(payload) {
  const index = state.agents.findIndex((agent) => agent.agent_id === payload.agent_id);
  if (index >= 0) {
    state.agents[index] = payload;
  } else {
    state.agents.push(payload);
  }
  renderAgents();
  renderTopbar();
}

function upsertTask(task) {
  const existing = state.tasks.get(task.task_id) || {};
  const next = {
    ...existing,
    ...task,
  };
  state.tasks.set(task.task_id, next);
  state.taskOrder = [task.task_id, ...state.taskOrder.filter((id) => id !== task.task_id)];
  renderTasks();
}

function compareTasksForDisplay(left, right) {
  const leftStatus = String(left?.status || "").toLowerCase();
  const rightStatus = String(right?.status || "").toLowerCase();
  const leftPriority = TASK_STATUS_PRIORITY[leftStatus] ?? Number.MAX_SAFE_INTEGER;
  const rightPriority = TASK_STATUS_PRIORITY[rightStatus] ?? Number.MAX_SAFE_INTEGER;
  if (leftPriority !== rightPriority) {
    return leftPriority - rightPriority;
  }

  const timeComparison = compareDateValues(left?.updated_at, right?.updated_at);
  if (timeComparison !== 0) {
    return -timeComparison;
  }

  return String(right?.task_id || "").localeCompare(String(left?.task_id || ""));
}

function inferTaskKind(taskId) {
  return state.tasks.get(taskId)?.kind || "transfer";
}

function getDownloadFileName(response, fallbackName) {
  const disposition = response.headers.get("content-disposition") || "";
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }

  const quotedMatch = disposition.match(/filename="([^"]+)"/i);
  if (quotedMatch?.[1]) {
    return quotedMatch[1];
  }

  const plainMatch = disposition.match(/filename=([^;]+)/i);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }

  return fallbackName;
}

function findTaskPath(taskId) {
  return state.tasks.get(taskId)?.path || null;
}

function getHashTaskResult(task) {
  if (task?.kind !== "file.hash.request" || task?.status !== "completed") {
    return null;
  }
  const result = task.result;
  if (!result || typeof result !== "object" || !result.digest) {
    return null;
  }
  return result;
}

function pushToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type === "error" ? "error" : ""}`;
  toast.textContent = message;
  nodes.toastStack.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3600);
}

function handleTooltipMouseOver(event) {
  const target = getTooltipTarget(event.target);
  if (!target || target === tooltipState.target) {
    return;
  }
  showFloatingTooltip(target);
}

function handleTooltipMouseOut(event) {
  if (!tooltipState.target) {
    return;
  }
  const currentTarget = getTooltipTarget(event.target);
  if (currentTarget !== tooltipState.target) {
    return;
  }
  if (event.relatedTarget && tooltipState.target.contains(event.relatedTarget)) {
    return;
  }
  hideFloatingTooltip();
}

function handleTooltipFocusIn(event) {
  const target = getTooltipTarget(event.target);
  if (!target) {
    return;
  }
  showFloatingTooltip(target);
}

function handleTooltipFocusOut(event) {
  if (!tooltipState.target) {
    return;
  }
  if (event.relatedTarget && tooltipState.target.contains(event.relatedTarget)) {
    return;
  }
  hideFloatingTooltip();
}

function getTooltipTarget(node) {
  const target = node?.closest?.("[data-tooltip]");
  if (!target || target.disabled) {
    return null;
  }
  const text = String(target.getAttribute("data-tooltip") || "").trim();
  return text ? target : null;
}

function showFloatingTooltip(target) {
  tooltipState.target = target;
  nodes.floatingTooltip.textContent = String(target.getAttribute("data-tooltip") || "");
  nodes.floatingTooltip.classList.remove("hidden");
  nodes.floatingTooltip.setAttribute("aria-hidden", "false");
  syncFloatingTooltipPosition();
  nodes.floatingTooltip.classList.add("is-visible");
}

function hideFloatingTooltip() {
  tooltipState.target = null;
  nodes.floatingTooltip.classList.remove("is-visible", "is-below");
  nodes.floatingTooltip.classList.add("hidden");
  nodes.floatingTooltip.textContent = "";
  nodes.floatingTooltip.setAttribute("aria-hidden", "true");
}

function syncFloatingTooltip() {
  if (!tooltipState.target) {
    return;
  }
  const nextTarget = getTooltipTarget(tooltipState.target);
  if (!nextTarget) {
    hideFloatingTooltip();
    return;
  }
  nodes.floatingTooltip.textContent = String(nextTarget.getAttribute("data-tooltip") || "");
  syncFloatingTooltipPosition();
}

function syncFloatingTooltipPosition() {
  if (!tooltipState.target || nodes.floatingTooltip.classList.contains("hidden")) {
    return;
  }

  const targetRect = tooltipState.target.getBoundingClientRect();
  const tooltipRect = nodes.floatingTooltip.getBoundingClientRect();
  let left = targetRect.left + (targetRect.width - tooltipRect.width) / 2;
  left = Math.min(
    Math.max(TOOLTIP_MARGIN, left),
    window.innerWidth - tooltipRect.width - TOOLTIP_MARGIN
  );

  let top = targetRect.top - tooltipRect.height - TOOLTIP_GAP;
  const shouldPlaceBelow = top < TOOLTIP_MARGIN;
  if (shouldPlaceBelow) {
    top = targetRect.bottom + TOOLTIP_GAP;
  }

  top = Math.min(
    Math.max(TOOLTIP_MARGIN, top),
    window.innerHeight - tooltipRect.height - TOOLTIP_MARGIN
  );

  nodes.floatingTooltip.classList.toggle("is-below", shouldPlaceBelow);
  nodes.floatingTooltip.style.left = `${Math.round(left)}px`;
  nodes.floatingTooltip.style.top = `${Math.round(top)}px`;
}

function cleanupPreviewAsset() {
  if (state.preview?.url) {
    URL.revokeObjectURL(state.preview.url);
  }
}

function createEmptyPreviewState(entry = null) {
  return {
    entry,
    loading: false,
    kind: null,
    text: "",
    url: null,
    error: "",
  };
}

function buildBreadcrumbs(path, root) {
  if (!root) {
    return [{ label: path, path }];
  }

  const crumbs = [{ label: displayPathLabel(root, root), path: root }];
  if (path === root) {
    return crumbs;
  }

  const relative = path.slice(root.length).replace(/^\/+/, "");
  const parts = relative ? relative.split("/") : [];
  let current = root;
  for (const part of parts) {
    current = normalizeUnixPath(`${current}/${part}`);
    crumbs.push({ label: part, path: current });
  }
  return crumbs;
}

function displayPathLabel(label, path) {
  if (label === path) {
    const parts = path.split("/").filter(Boolean);
    return parts.at(-1) || path || "/";
  }
  return label;
}

function findMatchingRoot(path, roots) {
  return [...roots]
    .sort((a, b) => b.length - a.length)
    .find((root) => path === root || path.startsWith(`${root}/`)) || roots[0] || null;
}

function parentPath(path) {
  if (!path || path === "/") return "/";
  const parts = path.split("/").filter(Boolean);
  if (parts.length <= 1) {
    return path.startsWith("/") ? "/" : parts[0] || "/";
  }
  return `/${parts.slice(0, -1).join("/")}`;
}

function normalizeUnixPath(path) {
  const segments = path.split("/").filter(Boolean);
  return `${path.startsWith("/") ? "/" : ""}${segments.join("/")}` || "/";
}

function isAbsolutePath(path) {
  return String(path || "").startsWith("/");
}

function isPreviewable(entry) {
  return isPreviewableText(entry) || isPreviewableImage(entry);
}

function isPreviewableText(entry) {
  return PREVIEWABLE_TEXT_EXTENSIONS.has(fileExtension(entry.name));
}

function isPreviewableImage(entry) {
  return PREVIEWABLE_IMAGE_EXTENSIONS.has(fileExtension(entry.name));
}

function isZipArchive(entry) {
  return fileExtension(entry.name) === "zip";
}

function fileExtension(name) {
  const parts = String(name).toLowerCase().split(".");
  return parts.length > 1 ? parts.at(-1) : "";
}

function isHiddenEntry(entry) {
  return String(entry?.name || "").startsWith(".");
}

function formatBytes(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 1024) {
    return `${number || 0} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let current = number / 1024;
  let unitIndex = 0;
  while (current >= 1024 && unitIndex < units.length - 1) {
    current /= 1024;
    unitIndex += 1;
  }
  return `${current.toFixed(current >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = parseDateValue(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

function compareDateValues(left, right) {
  const leftDate = parseDateValue(left);
  const rightDate = parseDateValue(right);
  const leftTime = leftDate.getTime();
  const rightTime = rightDate.getTime();

  if (Number.isNaN(leftTime) && Number.isNaN(rightTime)) {
    return String(left || "").localeCompare(String(right || ""));
  }
  if (Number.isNaN(leftTime)) {
    return -1;
  }
  if (Number.isNaN(rightTime)) {
    return 1;
  }
  return leftTime - rightTime;
}

function parseDateValue(value) {
  const direct = new Date(value);
  if (!Number.isNaN(direct.getTime())) {
    return direct;
  }

  const text = String(value || "").trim();
  const timeRsMatch = text.match(
    /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}(?:\.\d+)?) ([+-]\d{2}:\d{2})(?::\d{2})?$/
  );
  if (timeRsMatch) {
    const [, datePart, timePart, offsetPart] = timeRsMatch;
    return new Date(`${datePart}T${timePart}${offsetPart}`);
  }

  return new Date(Number.NaN);
}

function humanizeTaskKind(kind) {
  const mapping = {
    download: "Download",
    "transfer.download.start": "Download",
    "transfer.upload.start": "Upload",
    "file.hash.request": "Hash",
    "file.zip.request": "Zip",
    "file.unzip.request": "Unzip",
    "task.error": "Task Error",
    transfer: "Transfer",
  };
  return mapping[kind] || String(kind || "Task");
}

function buildFileStatsText(itemCount, selectedEntries) {
  const itemText = `${itemCount} item${itemCount === 1 ? "" : "s"}`;
  if (selectedEntries.length === 0) {
    return itemText;
  }

  const fileCount = selectedEntries.filter((entry) => entry.file_type !== "directory").length;
  const dirCount = selectedEntries.filter((entry) => entry.file_type === "directory").length;
  const parts = [`${itemText}`, `${selectedEntries.length} selected`];
  if (fileCount > 0) {
    parts.push(`${fileCount} file${fileCount === 1 ? "" : "s"}`);
  }
  if (dirCount > 0) {
    parts.push(`${dirCount} folder${dirCount === 1 ? "" : "s"}`);
  }
  return parts.join(" • ");
}
