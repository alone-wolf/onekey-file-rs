import { computed, reactive, watch } from "vue";
import type { VirtualFileEntry } from "@/types/resources";
import {
  copyVirtualPaths,
  deleteVirtualPath,
  downloadVirtualFileResponse,
  downloadVirtualSelectionAsZipResponse,
  hashVirtualPath,
  mkdirVirtualPath,
  moveVirtualPath,
  readVirtualBlob,
  readVirtualText,
  renameVirtualPath,
  unzipVirtualPath,
  uploadVirtualFile,
  zipVirtualPaths,
} from "@/api/virtual-fs";
import { appendVirtualPath } from "@/lib/virtual-path";
import { useFilesStore } from "@/stores/files";
import {
  NAVIGATION_HISTORY_SILENT,
  useNavigationStore,
} from "@/stores/navigation";
import { useResourcesStore } from "@/stores/resources";
import { useUiStore } from "@/stores/ui";
import {
  resolveUnifiedDownloadState,
  type UnifiedDownloadMode,
} from "@/lib/download-mode";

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
  entry: null as VirtualFileEntry | null,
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

function isPreviewableText(entry: VirtualFileEntry): boolean {
  return PREVIEWABLE_TEXT_EXTENSIONS.has(fileExtension(entry.name));
}

function isPreviewableImage(entry: VirtualFileEntry): boolean {
  return PREVIEWABLE_IMAGE_EXTENSIONS.has(fileExtension(entry.name));
}

function isZipArchive(entry: VirtualFileEntry): boolean {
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

const files = useFilesStore();
const navigation = useNavigationStore();
const resources = useResourcesStore();
const ui = useUiStore();

const selectedEntries = computed(() => {
  const byPath = new Map(files.activeEntries.value.map((entry) => [entry.path, entry]));
  return files.activeSelectedPaths.value
    .map((path) => byPath.get(path))
    .filter((entry): entry is VirtualFileEntry => Boolean(entry));
});

const selectedEntry = computed(() => selectedEntries.value[0] ?? null);
const currentLocation = computed(() => files.currentLocation.value);
const currentCapabilities = computed(() => currentLocation.value?.capabilities ?? []);
const currentReadonly = computed(() => currentLocation.value?.readonly ?? false);
const canPreview = computed(() => {
  const entry = selectedEntry.value;
  return Boolean(entry && (isPreviewableText(entry) || isPreviewableImage(entry)));
});
const canHash = computed(() => Boolean(selectedEntry.value && selectedEntry.value.file_type !== "directory"));
const unifiedDownloadState = computed(() =>
  resolveUnifiedDownloadState(selectedEntries.value, currentCapabilities.value),
);
const unifiedDownloadMode = computed<UnifiedDownloadMode>(() => unifiedDownloadState.value.mode);
const canUnifiedDownload = computed(() => unifiedDownloadState.value.enabled);
const unifiedDownloadTooltip = computed(() => unifiedDownloadState.value.tooltip);
const canUpload = computed(
  () => Boolean(files.currentPath.value && supportsCapability("upload") && !currentReadonly.value),
);
const canCreateFolder = computed(
  () => Boolean(files.currentPath.value && supportsCapability("mkdir") && !currentReadonly.value),
);
const canRename = computed(
  () => selectedEntries.value.length === 1 && supportsCapability("rename") && !currentReadonly.value,
);
const canMove = computed(
  () => selectedEntries.value.length === 1 && supportsCapability("move") && !currentReadonly.value,
);
const canCopy = computed(
  () =>
    selectedEntries.value.length === 1 &&
    selectedEntries.value[0]?.file_type !== "directory" &&
    resources.managedRoots.value.length > 1,
);
const canDelete = computed(
  () => selectedEntries.value.length > 0 && supportsCapability("delete") && !currentReadonly.value,
);
const canZip = computed(
  () => selectedEntries.value.length > 0 && supportsCapability("zip") && !currentReadonly.value,
);
const canUnzip = computed(
  () =>
    Boolean(selectedEntry.value && isZipArchive(selectedEntry.value)) &&
    supportsCapability("unzip") &&
    !currentReadonly.value,
);

function supportsCapability(capability: string): boolean {
  return currentCapabilities.value.includes(capability);
}

function canWriteCurrentRoot(): boolean {
  return !currentReadonly.value;
}

function ensureWritableRoot(actionLabel: string): void {
  if (!canWriteCurrentRoot()) {
    throw new Error(`${actionLabel} is disabled on a readonly root`);
  }
}

function resetPreviewState(entry: VirtualFileEntry | null): void {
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
  () => files.activeSelectedPaths.value,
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

function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function startDownload(entry: VirtualFileEntry): Promise<void> {
  const { blob, response } = await downloadVirtualFileResponse(entry.path);
  triggerBrowserDownload(blob, deriveDownloadFileName(response, entry.name));
  ui.setNotice(`Download started: ${entry.name}`, "success");
}

async function downloadSelection(): Promise<void> {
  const entry =
    selectedEntries.value.length === 1 && selectedEntries.value[0]?.file_type !== "directory"
      ? selectedEntries.value[0]
      : null;
  if (!entry) {
    return;
  }

  await startDownload(entry);
}

function deriveZipDownloadName(entries: VirtualFileEntry[]): string {
  if (entries.length === 1 && entries[0]) {
    return `${entries[0].name}.zip`;
  }
  return "selected-items.zip";
}

async function downloadSelectionAsZip(): Promise<void> {
  if (!supportsCapability("download_zip")) {
    throw new Error("Current root does not allow zip download");
  }

  if (
    selectedEntries.value.length === 0 ||
    (selectedEntries.value.length === 1 && selectedEntries.value[0]?.file_type !== "directory")
  ) {
    return;
  }

  const fallbackName = deriveZipDownloadName(selectedEntries.value);
  const { blob, response } = await downloadVirtualSelectionAsZipResponse(
    selectedEntries.value.map((entry) => entry.path),
    fallbackName,
  );
  const fileName = deriveDownloadFileName(response, fallbackName);
  triggerBrowserDownload(blob, fileName);
  ui.setNotice(`Zip download started: ${fileName}`, "success");
}

async function downloadSelectionSmart(): Promise<void> {
  if (unifiedDownloadMode.value === "file") {
    await downloadSelection();
    return;
  }

  if (unifiedDownloadMode.value === "zip") {
    await downloadSelectionAsZip();
  }
}

async function openPreview(entry: VirtualFileEntry): Promise<void> {
  if (!isPreviewableText(entry) && !isPreviewableImage(entry)) {
    return;
  }

  cleanupPreviewAsset();
  previewState.loading = true;
  previewState.error = "";
  previewState.entry = entry;
  previewState.kind = null;
  previewState.text = "";

  try {
    if (isPreviewableImage(entry)) {
      previewState.kind = "image";
      const { blob } = await readVirtualBlob(entry.path);
      previewState.imageUrl = URL.createObjectURL(blob);
      return;
    }

    if (isPreviewableText(entry)) {
      previewState.kind = "text";
      previewState.text = await readVirtualText(entry.path);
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
  ensureWritableRoot("Create folder");
  if (!supportsCapability("mkdir")) {
    throw new Error("Current root does not allow creating directories");
  }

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

  await mkdirVirtualPath(appendVirtualPath(files.currentPath.value, folderName));
  ui.setNotice(`Folder created: ${folderName}`, "success");
  await refreshCurrentDirectory();
}

async function renameSelection(): Promise<void> {
  ensureWritableRoot("Rename");
  if (!supportsCapability("rename")) {
    throw new Error("Current root does not allow renaming");
  }

  const entry = selectedEntry.value;
  if (!entry) {
    return;
  }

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

  await renameVirtualPath(entry.path, nextName);
  ui.setNotice(`Renamed to ${nextName}`, "success");
  await refreshCurrentDirectory();
}

async function moveSelection(): Promise<void> {
  ensureWritableRoot("Move");
  if (!supportsCapability("move")) {
    throw new Error("Current root does not allow moving entries");
  }

  const entry = selectedEntry.value;
  if (!entry) {
    return;
  }

  const targetPath = (
    await ui.openPromptDialog({
      title: "Move",
      message: `Move ${entry.name} to a target virtual path.`,
      initialValue: appendVirtualPath(files.currentPath.value, entry.name),
      placeholder: "/agents/{agent}/{root}/path",
      confirmLabel: "Move",
    })
  )?.trim();
  if (!targetPath || targetPath === entry.path) {
    return;
  }

  const result = await moveVirtualPath(entry.path, targetPath);
  if ("task_id" in result) {
    ui.setNotice(`Cross-agent copy task accepted: ${result.task_id}`, "success");
  } else {
    ui.setNotice(`Moved to ${targetPath}`, "success");
  }
  await refreshCurrentDirectory();
}

async function copySelection(): Promise<void> {
  const entry = selectedEntry.value;
  if (!entry || entry.file_type === "directory") {
    return;
  }

  const targetPath = (
    await ui.openPromptDialog({
      title: "Copy",
      message: `Copy ${entry.name} to a target virtual path.`,
      initialValue: appendVirtualPath(files.currentPath.value, entry.name),
      placeholder: "/agents/{agent}/{root}/path",
      confirmLabel: "Copy",
    })
  )?.trim();
  if (!targetPath) {
    return;
  }

  const accepted = await copyVirtualPaths([entry.path], targetPath);
  ui.setNotice(`Copy task accepted: ${accepted.task_id}`, "success");
}

async function deleteSelection(): Promise<void> {
  ensureWritableRoot("Delete");
  if (!supportsCapability("delete")) {
    throw new Error("Current root does not allow deletion");
  }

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

  for (const entry of selectedEntries.value) {
    await deleteVirtualPath(entry.path, entry.file_type === "directory");
  }
  ui.setNotice("Delete completed", "success");
  await refreshCurrentDirectory();
}

async function hashSelection(): Promise<void> {
  const entry = selectedEntry.value;
  if (!entry) {
    return;
  }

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
  const accepted = await hashVirtualPath(entry.path, {
    algorithm,
    task_id: "",
  });
  ui.setNotice(`Hash task accepted: ${accepted.task_id}`, "success");
}

async function zipSelection(): Promise<void> {
  ensureWritableRoot("Zip");
  if (!supportsCapability("zip")) {
    throw new Error("Current root does not allow zip tasks");
  }

  if (!files.currentPath.value || selectedEntries.value.length === 0) {
    return;
  }

  const defaultTarget = appendVirtualPath(files.currentPath.value, "archive.zip");
  const targetPath = (
    await ui.openPromptDialog({
      title: "Zip",
      message: "Create a zip archive from the current selection.",
      initialValue: defaultTarget,
      placeholder: "/agents/{agent}/{root}/archive.zip",
      confirmLabel: "Start",
    })
  )?.trim();
  if (!targetPath) {
    return;
  }

  const accepted = await zipVirtualPaths(
    selectedEntries.value.map((entry) => entry.path),
    targetPath,
  );
  ui.setNotice(`Zip task accepted: ${accepted.task_id}`, "success");
}

async function unzipSelection(): Promise<void> {
  ensureWritableRoot("Unzip");
  if (!supportsCapability("unzip")) {
    throw new Error("Current root does not allow unzip tasks");
  }

  const entry = selectedEntry.value;
  if (!entry || !isZipArchive(entry) || !files.currentPath.value) {
    return;
  }

  const targetDir = (
    await ui.openPromptDialog({
      title: "Unzip",
      message: `Extract ${entry.name} into a target virtual directory.`,
      initialValue: files.currentPath.value,
      placeholder: "/agents/{agent}/{root}/target-directory",
      confirmLabel: "Start",
    })
  )?.trim();
  if (!targetDir) {
    return;
  }

  const accepted = await unzipVirtualPath(entry.path, targetDir);
  ui.setNotice(`Unzip task accepted: ${accepted.task_id}`, "success");
}

async function uploadIntoCurrentDirectory(fileList: FileList | null): Promise<void> {
  ensureWritableRoot("Upload");
  if (!supportsCapability("upload")) {
    throw new Error("Current root does not allow upload");
  }

  if (!fileList || !files.currentPath.value) {
    return;
  }

  for (const file of Array.from(fileList)) {
    const targetPath = appendVirtualPath(files.currentPath.value, file.name);
    await uploadVirtualFile(targetPath, file);
  }
  ui.setNotice(`Uploaded ${fileList.length} file(s)`, "success");
  await refreshCurrentDirectory();
}

function openContextActionsFor(
  entry: VirtualFileEntry,
): Array<{ key: string; label: string; disabled?: boolean; run: () => Promise<unknown> }> {
  const actions: Array<{ key: string; label: string; disabled?: boolean; run: () => Promise<unknown> }> = [];

  if (entry.file_type === "directory") {
    actions.push({
      key: "open",
      label: "Open",
      run: () => navigation.navigateToPath(entry.path),
    });
    if (canUnifiedDownload.value) {
      actions.push({
        key: "download",
        label: "Download",
        run: downloadSelectionSmart,
      });
    }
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
      run: hashSelection,
    });
    if (canUnifiedDownload.value) {
      actions.push({
        key: "download",
        label: "Download",
        run: downloadSelectionSmart,
      });
    }
    actions.push({
      key: "copy",
      label: "Copy",
      run: copySelection,
    });
  }

  actions.push({
    key: "rename",
    label: "Rename",
    disabled: !supportsCapability("rename") || currentReadonly.value,
    run: renameSelection,
  });
  actions.push({
    key: "move",
    label: "Move",
    disabled: !supportsCapability("move") || currentReadonly.value,
    run: moveSelection,
  });
  actions.push({
    key: "delete",
    label: "Delete",
    disabled: !supportsCapability("delete") || currentReadonly.value,
    run: deleteSelection,
  });
  actions.push({
    key: "zip",
    label: "Zip",
    disabled: !supportsCapability("zip") || currentReadonly.value,
    run: zipSelection,
  });

  if (isZipArchive(entry)) {
    actions.push({
      key: "unzip",
      label: "Unzip",
      disabled: !supportsCapability("unzip") || currentReadonly.value,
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
    isPreviewable: (entry: VirtualFileEntry | null | undefined) =>
      Boolean(entry && (isPreviewableText(entry) || isPreviewableImage(entry))),
    canPreview,
    canHash,
    unifiedDownloadMode,
    canUnifiedDownload,
    unifiedDownloadTooltip,
    canUpload,
    canCreateFolder,
    canRename,
    canMove,
    canCopy,
    canDelete,
    canZip,
    canUnzip,
    previewSelection,
    openPreview,
    downloadSelectionSmart,
    startDownload,
    createFolder,
    renameSelection,
    moveSelection,
    copySelection,
    deleteSelection,
    hashSelection,
    zipSelection,
    unzipSelection,
    uploadIntoCurrentDirectory,
    openContextActionsFor,
    clearPreview: () => resetPreviewState(selectedEntries.value.length === 1 ? selectedEntry.value : null),
  };
}
