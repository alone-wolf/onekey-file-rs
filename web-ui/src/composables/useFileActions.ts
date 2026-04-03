import { computed, reactive, watch } from "vue";
import type { FileEntry } from "@/types/api";
import {
  downloadFileResponse,
  hashFile,
  mkdir,
  move,
  readFileBlob,
  readFileContent,
  remove as deletePath,
  rename,
  unzipPath,
  uploadFile,
  zipPaths,
} from "@/api/files";
import { useAgentsStore } from "@/stores/agents";
import { useFilesStore } from "@/stores/files";
import {
  NAVIGATION_HISTORY_SILENT,
  useNavigationStore,
} from "@/stores/navigation";
import { useUiStore } from "@/stores/ui";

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
const HASH_ALGORITHM_OPTIONS = [
  { label: "SHA-256", value: "sha256" },
  { label: "SHA-1", value: "sha1" },
  { label: "MD5", value: "md5" },
] as const;

const previewState = reactive({
  entry: null as FileEntry | null,
  loading: false,
  kind: null as "text" | "image" | null,
  text: "",
  imageUrl: "",
  error: "",
});

function cleanupPreviewAsset(): void {
  if (previewState.imageUrl) {
    URL.revokeObjectURL(previewState.imageUrl);
  }
  previewState.imageUrl = "";
}

function fileExtension(name: string): string {
  const parts = String(name).toLowerCase().split(".");
  return parts.length > 1 ? parts.at(-1) || "" : "";
}

function isPreviewableText(entry: FileEntry): boolean {
  return PREVIEWABLE_TEXT_EXTENSIONS.has(fileExtension(entry.name));
}

function isPreviewableImage(entry: FileEntry): boolean {
  return PREVIEWABLE_IMAGE_EXTENSIONS.has(fileExtension(entry.name));
}

function isZipArchive(entry: FileEntry): boolean {
  return fileExtension(entry.name) === "zip";
}

function deriveDownloadFileName(response: Response, fallbackName: string): string {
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
    return plainMatch[1];
  }

  return fallbackName;
}

const agents = useAgentsStore();
const files = useFilesStore();
const navigation = useNavigationStore();
const ui = useUiStore();

const selectedEntries = computed(() => {
  const byPath = new Map(files.state.entries.map((entry) => [entry.path, entry]));
  return files.selectedPaths.value
    .map((path) => byPath.get(path))
    .filter((entry): entry is FileEntry => Boolean(entry));
});

const selectedEntry = computed(() => selectedEntries.value[0] ?? null);

function resetPreviewState(entry: FileEntry | null): void {
  cleanupPreviewAsset();
  previewState.entry = entry;
  previewState.loading = false;
  previewState.kind = null;
  previewState.text = "";
  previewState.error = "";
}

function syncPreviewSelection(): void {
  const single = selectedEntries.value.length === 1 ? selectedEntry.value : null;
  if (!single || previewState.entry?.path !== single.path) {
    resetPreviewState(single);
  }
}

watch(
  () => files.selectedPaths.value,
  () => {
    syncPreviewSelection();
  },
);

async function refreshCurrentDirectory(): Promise<void> {
  if (!files.currentPath.value) {
    return;
  }

  await navigation.navigateToPath(files.currentPath.value, {
    history: NAVIGATION_HISTORY_SILENT,
    showError: false,
  });
}

function ensureAgentId(): string {
  const agentId = agents.selectedAgentId.value;
  if (!agentId) {
    throw new Error("No agent selected");
  }
  return agentId;
}

function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function startDownload(entry: FileEntry): Promise<void> {
  const agentId = ensureAgentId();
  const { blob, response } = await downloadFileResponse(agentId, entry.path);
  triggerBrowserDownload(blob, deriveDownloadFileName(response, entry.name));
  ui.setNotice(`Download started: ${entry.name}`, "success");
}

async function downloadSelection(): Promise<void> {
  for (const entry of selectedEntries.value.filter((item) => item.file_type !== "directory")) {
    await startDownload(entry);
  }
}

async function openPreview(entry: FileEntry): Promise<void> {
  if (!isPreviewableText(entry) && !isPreviewableImage(entry)) {
    return;
  }

  const agentId = ensureAgentId();
  cleanupPreviewAsset();
  previewState.loading = true;
  previewState.error = "";
  previewState.entry = entry;
  previewState.kind = null;
  previewState.text = "";

  try {
    if (isPreviewableImage(entry)) {
      previewState.kind = "image";
      const { blob } = await readFileBlob(agentId, entry.path);
      previewState.imageUrl = URL.createObjectURL(blob);
      return;
    }

    if (isPreviewableText(entry)) {
      previewState.kind = "text";
      previewState.text = await readFileContent(agentId, entry.path);
      return;
    }

    previewState.error = "Preview is not available for this file type.";
  } catch (error) {
    previewState.error = error instanceof Error ? error.message : "Preview failed";
  } finally {
    previewState.loading = false;
  }
}

async function previewSelection(): Promise<void> {
  if (selectedEntry.value) {
    await openPreview(selectedEntry.value);
  }
}

async function createFolder(): Promise<void> {
  const agentId = ensureAgentId();
  const folderName = (
    await ui.openPromptDialog({
      title: "New Folder",
      message: "Create a folder in the current directory.",
      initialValue: "new-folder",
      placeholder: "Folder name",
      confirmLabel: "Create",
    })
  )?.trim();
  if (!folderName || !files.currentPath.value) {
    return;
  }

  await mkdir(agentId, {
    path: `${files.currentPath.value.replace(/\/$/, "")}/${folderName}`,
  });
  ui.setNotice(`Folder created: ${folderName}`, "success");
  await refreshCurrentDirectory();
}

async function renameSelection(): Promise<void> {
  const entry = selectedEntry.value;
  if (!entry) {
    return;
  }

  const agentId = ensureAgentId();
  const nextName = (
    await ui.openPromptDialog({
      title: "Rename",
      message: `Rename ${entry.name}.`,
      initialValue: entry.name,
      placeholder: "New name",
      confirmLabel: "Rename",
    })
  )?.trim();
  if (!nextName || nextName === entry.name) {
    return;
  }

  await rename(agentId, {
    path: entry.path,
    new_name: nextName,
    overwrite: true,
  });
  ui.setNotice(`Renamed to ${nextName}`, "success");
  await refreshCurrentDirectory();
}

async function moveSelection(): Promise<void> {
  const entry = selectedEntry.value;
  if (!entry) {
    return;
  }

  const agentId = ensureAgentId();
  const targetPath = (
    await ui.openPromptDialog({
      title: "Move",
      message: `Move ${entry.name} to an absolute destination path.`,
      initialValue: entry.path,
      placeholder: "/absolute/path",
      confirmLabel: "Move",
    })
  )?.trim();
  if (!targetPath || targetPath === entry.path) {
    return;
  }

  await move(agentId, {
    src_path: entry.path,
    dst_path: targetPath,
    overwrite: true,
  });
  ui.setNotice(`Moved to ${targetPath}`, "success");
  await refreshCurrentDirectory();
}

async function deleteSelection(): Promise<void> {
  if (selectedEntries.value.length === 0) {
    return;
  }

  const confirmed = await ui.openConfirmDialog({
    title: "Delete",
    message: `Delete ${selectedEntries.value.length} selected item(s)?`,
    confirmLabel: "Delete",
    danger: true,
  });
  if (!confirmed) {
    return;
  }

  const agentId = ensureAgentId();
  for (const entry of selectedEntries.value) {
    await deletePath(agentId, {
      path: entry.path,
      recursive: entry.file_type === "directory",
    });
  }
  ui.setNotice("Delete completed", "success");
  await refreshCurrentDirectory();
}

async function hashSelection(): Promise<void> {
  const entry = selectedEntry.value;
  if (!entry) {
    return;
  }

  const agentId = ensureAgentId();
  const algorithm =
    (
      await ui.openSelectDialog({
        title: "Calculate Hash",
        message: `Choose the hash algorithm for ${entry.name}.`,
        initialValue: "sha256",
        confirmLabel: "Start",
        options: [...HASH_ALGORITHM_OPTIONS],
      })
    )?.trim() || "sha256";
  const accepted = await hashFile(agentId, {
    path: entry.path,
    algorithm,
    task_id: "",
  });
  ui.setNotice(`Hash task accepted: ${accepted.task_id}`, "success");
}

async function zipSelection(): Promise<void> {
  if (!files.currentPath.value || selectedEntries.value.length === 0) {
    return;
  }

  const agentId = ensureAgentId();
  const defaultTarget = `${files.currentPath.value.replace(/\/$/, "")}/archive.zip`;
  const targetPath = (
    await ui.openPromptDialog({
      title: "Zip",
      message: "Create a zip archive from the current selection.",
      initialValue: defaultTarget,
      placeholder: "/absolute/archive.zip",
      confirmLabel: "Start",
    })
  )?.trim();
  if (!targetPath) {
    return;
  }

  const accepted = await zipPaths(agentId, {
    task_id: "",
    source_paths: selectedEntries.value.map((entry) => entry.path),
    target_path: targetPath,
    overwrite: true,
  });
  ui.setNotice(`Zip task accepted: ${accepted.task_id}`, "success");
}

async function unzipSelection(): Promise<void> {
  const entry = selectedEntry.value;
  if (!entry || !isZipArchive(entry) || !files.currentPath.value) {
    return;
  }

  const agentId = ensureAgentId();
  const targetDir = (
    await ui.openPromptDialog({
      title: "Unzip",
      message: `Extract ${entry.name} into a target directory.`,
      initialValue: files.currentPath.value,
      placeholder: "/absolute/target-directory",
      confirmLabel: "Start",
    })
  )?.trim();
  if (!targetDir) {
    return;
  }

  const accepted = await unzipPath(agentId, {
    task_id: "",
    archive_path: entry.path,
    target_dir: targetDir,
    overwrite: true,
  });
  ui.setNotice(`Unzip task accepted: ${accepted.task_id}`, "success");
}

async function uploadIntoCurrentDirectory(fileList: FileList | null): Promise<void> {
  if (!fileList || !files.currentPath.value) {
    return;
  }

  const agentId = ensureAgentId();
  for (const file of Array.from(fileList)) {
    const targetPath = `${files.currentPath.value.replace(/\/$/, "")}/${file.name}`;
    await uploadFile(agentId, targetPath, file);
  }
  ui.setNotice(`Uploaded ${fileList.length} file(s)`, "success");
  await refreshCurrentDirectory();
}

function openContextActionsFor(
  entry: FileEntry,
): Array<{ key: string; label: string; run: () => Promise<unknown> }> {
  const actions: Array<{ key: string; label: string; run: () => Promise<unknown> }> = [];

  if (entry.file_type === "directory") {
    actions.push({
      key: "open",
      label: "Open",
      run: () => navigation.navigateToPath(entry.path),
    });
  } else {
    if (isPreviewableText(entry) || isPreviewableImage(entry)) {
      actions.push({
        key: "preview",
        label: "Preview",
        run: () => openPreview(entry),
      });
    }

    actions.push({
      key: "hash",
      label: "Hash",
      run: async () => {
        const agentId = ensureAgentId();
        const algorithm =
          (
            await ui.openSelectDialog({
              title: "Calculate Hash",
              message: `Choose the hash algorithm for ${entry.name}.`,
              initialValue: "sha256",
              confirmLabel: "Start",
              options: [...HASH_ALGORITHM_OPTIONS],
            })
          )?.trim() || "sha256";
        const accepted = await hashFile(agentId, {
          path: entry.path,
          algorithm,
          task_id: "",
        });
        ui.setNotice(`Hash task accepted: ${accepted.task_id}`, "success");
      },
    });
    actions.push({
      key: "download",
      label: "Download",
      run: () => startDownload(entry),
    });
  }

  actions.push({
    key: "rename",
    label: "Rename",
    run: renameSelection,
  });
  actions.push({
    key: "move",
    label: "Move",
    run: moveSelection,
  });
  actions.push({
    key: "delete",
    label: "Delete",
    run: deleteSelection,
  });
  actions.push({
    key: "zip",
    label: "Zip",
    run: zipSelection,
  });

  if (isZipArchive(entry)) {
    actions.push({
      key: "unzip",
      label: "Unzip",
      run: unzipSelection,
    });
  }

  return actions;
}

export function useFileActions() {
  return {
    previewState,
    selectedEntry,
    selectedEntries,
    isPreviewable: (entry: FileEntry | null | undefined) =>
      Boolean(entry && (isPreviewableText(entry) || isPreviewableImage(entry))),
    canPreview: computed(() => {
      const entry = selectedEntry.value;
      return Boolean(entry && (isPreviewableText(entry) || isPreviewableImage(entry)));
    }),
    canHash: computed(() => Boolean(selectedEntry.value && selectedEntry.value.file_type !== "directory")),
    canDownload: computed(
      () => selectedEntries.value.some((entry) => entry.file_type !== "directory"),
    ),
    canRename: computed(() => selectedEntries.value.length === 1),
    canMove: computed(() => selectedEntries.value.length === 1),
    canDelete: computed(() => selectedEntries.value.length > 0),
    canZip: computed(() => selectedEntries.value.length > 0),
    canUnzip: computed(() => Boolean(selectedEntry.value && isZipArchive(selectedEntry.value))),
    previewSelection,
    openPreview,
    downloadSelection,
    startDownload,
    createFolder,
    renameSelection,
    moveSelection,
    deleteSelection,
    hashSelection,
    zipSelection,
    unzipSelection,
    uploadIntoCurrentDirectory,
    openContextActionsFor,
    clearPreview: () => resetPreviewState(selectedEntries.value.length === 1 ? selectedEntry.value : null),
  };
}
