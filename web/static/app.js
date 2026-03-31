const state = {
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
  modalOpen: false,
  contextMenuOpen: false,
  socket: null,
};

const nodes = {
  agentList: document.querySelector("#agentList"),
  agentCount: document.querySelector("#agentCount"),
  treeStatus: document.querySelector("#treeStatus"),
  directoryTree: document.querySelector("#directoryTree"),
  selectedAgent: document.querySelector("#selectedAgent"),
  currentPathLabel: document.querySelector("#currentPathLabel"),
  pathInput: document.querySelector("#pathInput"),
  filterInput: document.querySelector("#filterInput"),
  openPathBtn: document.querySelector("#openPathBtn"),
  refreshAgentsBtn: document.querySelector("#refreshAgentsBtn"),
  refreshCurrentBtn: document.querySelector("#refreshCurrentBtn"),
  breadcrumbs: document.querySelector("#breadcrumbs"),
  selectionSummary: document.querySelector("#selectionSummary"),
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
};

const PREVIEWABLE_TEXT_EXTENSIONS = new Set(["txt", "md", "json", "rs", "toml", "yaml", "yml", "log"]);
const PREVIEWABLE_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "bmp", "webp", "svg"]);

bindEvents();
renderAll();
loadAgents();
connectEvents();

function bindEvents() {
  nodes.refreshAgentsBtn.addEventListener("click", () => loadAgents(true));
  nodes.refreshCurrentBtn.addEventListener("click", () => refreshCurrentDirectory());
  nodes.openPathBtn.addEventListener("click", () => openPath(nodes.pathInput.value));
  nodes.pathInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      openPath(nodes.pathInput.value);
    }
  });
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

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.modalOpen) {
      closeDialog();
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
}

async function api(path, options = {}) {
  const response = await fetch(path, options);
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
    nodes.agentCount.textContent = `${state.agents.length}`;
    if (!preserveSelection || !state.selectedAgentId) {
      const next = state.agents[0]?.agent_id || null;
      state.selectedAgentId = next;
      state.currentPath = "";
      state.currentEntries = [];
      state.selectedPaths = [];
      cleanupPreviewAsset();
      state.preview = createEmptyPreviewState();
      if (next) {
        await selectAgent(next);
      } else {
        renderAll();
      }
      return;
    }

    if (!state.agents.some((agent) => agent.agent_id === state.selectedAgentId)) {
      const next = state.agents[0]?.agent_id || null;
      state.selectedAgentId = next;
      if (next) {
        await selectAgent(next);
        return;
      }
    }

    renderAgents();
    renderDirectoryTree();
    renderTopbar();
  } catch (error) {
    pushToast(`Load agents failed: ${error.message}`, "error");
  }
}

async function selectAgent(agentId) {
  state.selectedAgentId = agentId;
  state.selectedPaths = [];
  state.filterQuery = "";
  const agentView = getOrCreateAgentView(agentId);
  state.directoryCache = agentView.directoryCache;
  state.directoryExpanded = agentView.directoryExpanded;
  nodes.filterInput.value = "";
  cleanupPreviewAsset();
  state.preview = createEmptyPreviewState();
  const agent = getSelectedAgent();
  const rootPath = agent?.root_dirs?.[0] || "/";
  const targetPath = agentView.currentPath || rootPath;
  const opened = await openPath(targetPath, { focusTree: true });
  if (!opened && targetPath !== rootPath) {
    await openPath(rootPath, { focusTree: true });
  }
  renderAgents();
}

async function openPath(path, options = {}) {
  if (!state.selectedAgentId || !path) return;
  try {
    const data = await api(
      `/api/agents/${state.selectedAgentId}/files?path=${encodeURIComponent(path)}`
    );
    state.currentPath = data.path;
    getOrCreateAgentView(state.selectedAgentId).currentPath = data.path;
    state.currentEntries = data.entries || [];
    state.selectedPaths = [];
    cleanupPreviewAsset();
    state.preview = createEmptyPreviewState();
    nodes.pathInput.value = data.path;
    await ensureTreePath(data.path);
    renderAll();
    if (options.focusTree) {
      renderDirectoryTree();
    }
    return true;
  } catch (error) {
    pushToast(`Open path failed: ${error.message}`, "error");
    return false;
  }
}

async function refreshCurrentDirectory() {
  if (state.currentPath) {
    await openPath(state.currentPath);
  } else if (state.selectedAgentId) {
    await selectAgent(state.selectedAgentId);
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

  nodes.treeStatus.textContent = "Loading";
  try {
    const data = await api(
      `/api/agents/${state.selectedAgentId}/files?path=${encodeURIComponent(path)}`
    );
    state.directoryCache.set(path, data.entries || []);
  } catch (error) {
    pushToast(`Load directory tree failed: ${error.message}`, "error");
  } finally {
    nodes.treeStatus.textContent = "Ready";
  }
}

function renderAll() {
  renderAgents();
  renderDirectoryTree();
  renderTopbar();
  renderHiddenToggle();
  renderTable();
  renderSelectionSummary();
  renderToolbarState();
  renderPreview();
  renderTasks();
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
    item.addEventListener("click", () => selectAgent(agent.agent_id));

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

function renderDirectoryTree() {
  nodes.directoryTree.innerHTML = "";
  const agent = getSelectedAgent();
  if (!agent) {
    const empty = document.createElement("div");
    empty.className = "muted";
    empty.textContent = "Select an agent to browse its roots.";
    nodes.directoryTree.appendChild(empty);
    return;
  }

  const list = document.createElement("ul");
  list.className = "tree-list";
  for (const root of agent.root_dirs || []) {
    list.appendChild(renderTreeNode(root, root, 0));
  }
  nodes.directoryTree.appendChild(list);
}

function renderTreeNode(path, label, depth) {
  const item = document.createElement("li");
  item.className = "tree-node";

  const row = document.createElement("div");
  row.className = "tree-row";

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "tree-toggle";
  toggle.textContent = state.directoryExpanded.has(path) ? "−" : "+";
  toggle.addEventListener("click", async (event) => {
    event.stopPropagation();
    if (state.directoryExpanded.has(path)) {
      state.directoryExpanded.delete(path);
      renderDirectoryTree();
      return;
    }
    state.directoryExpanded.add(path);
    await ensureDirectoryLoaded(path);
    renderDirectoryTree();
  });

  const button = document.createElement("button");
  button.type = "button";
  button.className = `tree-label ${state.currentPath === path ? "active" : ""}`;
  button.style.marginLeft = `${depth * 0}px`;
  button.textContent = displayPathLabel(label, path);
  button.addEventListener("click", () => openPath(path));

  row.append(toggle, button);
  item.appendChild(row);

  if (state.directoryExpanded.has(path)) {
    const children = getVisibleDirectoryEntries(state.directoryCache.get(path) || []);
    if (children.length > 0) {
      const childList = document.createElement("ul");
      childList.className = "tree-list tree-children";
      for (const child of children.sort((a, b) => a.name.localeCompare(b.name))) {
        childList.appendChild(renderTreeNode(child.path, child.name, depth + 1));
      }
      item.appendChild(childList);
    }
  }

  return item;
}

function renderTopbar() {
  const agent = getSelectedAgent();
  nodes.selectedAgent.textContent = agent
    ? `${agent.display_name} [${agent.agent_id}]`
    : "No agent selected";
  nodes.currentPathLabel.textContent = `Path: ${state.currentPath || "-"}`;
  renderBreadcrumbs();
}

function renderHiddenToggle() {
  nodes.showHiddenBtn.classList.toggle("is-active", state.showHidden);
  nodes.showHiddenBtn.setAttribute("aria-pressed", state.showHidden ? "true" : "false");
  nodes.showHiddenBtn.textContent = state.showHidden ? "Hide Hidden" : "Show Hidden";
}

function renderBreadcrumbs() {
  nodes.breadcrumbs.innerHTML = "";
  if (!state.currentPath) {
    const placeholder = document.createElement("span");
    placeholder.className = "muted";
    placeholder.textContent = "No path selected";
    nodes.breadcrumbs.appendChild(placeholder);
    return;
  }

  const agent = getSelectedAgent();
  const root = findMatchingRoot(state.currentPath, agent?.root_dirs || []);
  const crumbs = buildBreadcrumbs(state.currentPath, root);
  crumbs.forEach((crumb, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "breadcrumb";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = crumb.label;
    button.addEventListener("click", () => openPath(crumb.path));
    wrapper.appendChild(button);
    if (index < crumbs.length - 1) {
      const divider = document.createElement("span");
      divider.className = "muted";
      divider.textContent = "›";
      wrapper.appendChild(divider);
    }
    nodes.breadcrumbs.appendChild(wrapper);
  });
}

function renderTable() {
  nodes.fileTableBody.innerHTML = "";
  const entries = getVisibleEntries();
  nodes.fileCountMeta.textContent = `${entries.length} item${entries.length === 1 ? "" : "s"}`;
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

  const badge = document.createElement("span");
  badge.className = "file-badge";
  badge.textContent = entry.file_type === "directory" ? "D" : isPreviewableImage(entry) ? "I" : "F";

  const meta = document.createElement("div");
  meta.className = "file-name-meta";
  const name = document.createElement("strong");
  name.textContent = entry.name;
  const path = document.createElement("span");
  path.textContent = entry.path;
  meta.append(name, path);

  wrapper.append(badge, meta);
  return wrapper;
}

function renderSelectionSummary() {
  const entries = getSelectedEntries();
  if (entries.length === 0) {
    nodes.selectionSummary.textContent = "No selection";
    return;
  }

  const fileCount = entries.filter((entry) => entry.file_type !== "directory").length;
  const dirCount = entries.filter((entry) => entry.file_type === "directory").length;
  nodes.selectionSummary.textContent = `${entries.length} selected • ${fileCount} file${fileCount === 1 ? "" : "s"} • ${dirCount} folder${dirCount === 1 ? "" : "s"}`;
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
  const tasks = state.taskOrder
    .map((taskId) => state.tasks.get(taskId))
    .filter(Boolean)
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
  message.textContent = task.message || `Updated ${formatDate(task.updated_at)}`;

  item.append(topline, path, message);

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
    actions.push({ label: "Open", run: () => openPath(entry.path) });
  } else {
    if (isPreviewable(entry)) {
      actions.push({ label: "Preview", run: () => openPreview(entry) });
    }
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
    openPath(entry.path);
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
    openPath(root);
    return;
  }
  const next = parentPath(state.currentPath) || state.currentPath;
  openPath(next);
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
    const response = await fetch(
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
    const response = await fetch(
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
    const input = field.multiline ? document.createElement("textarea") : document.createElement("input");
    input.id = `modal-${field.name}`;
    input.name = field.name;
    input.type = field.type || "text";
    input.value = field.value || "";
    input.placeholder = field.placeholder || "";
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
        updated_at: task.updated_at,
      });
    }
  } catch {
    // Ignore task refresh failures; websocket updates remain primary.
  }
}

function connectEvents() {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  state.socket = new WebSocket(`${protocol}//${window.location.host}/api/ws/events`);
  state.socket.addEventListener("message", (event) => {
    try {
      const data = JSON.parse(event.data);
      handleServerEvent(data);
    } catch (error) {
      pushToast(`Malformed event payload: ${error.message}`, "error");
    }
  });
  state.socket.addEventListener("close", () => {
    setTimeout(connectEvents, 1000);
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
        updated_at: event.payload.updated_at,
      });
      if (event.payload.status === "completed" || event.payload.status === "failed") {
        refreshCurrentDirectory();
      }
      break;
    case "task.error":
      upsertTask({
        task_id: event.payload.task_id || `error:${Date.now()}`,
        kind: "task.error",
        status: "failed",
        path: null,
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

function pushToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type === "error" ? "error" : ""}`;
  toast.textContent = message;
  nodes.toastStack.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3600);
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
    "file.zip.request": "Zip",
    "file.unzip.request": "Unzip",
    "task.error": "Task Error",
    transfer: "Transfer",
  };
  return mapping[kind] || String(kind || "Task");
}
