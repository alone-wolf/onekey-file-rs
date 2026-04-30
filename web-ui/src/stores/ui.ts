import { reactive, readonly, toRefs } from "vue";
import { usePreferencesStore } from "@/stores/preferences";
import type { VirtualFileEntry } from "@/types/resources";

const preferences = usePreferencesStore();

interface PromptDialogState {
  open: boolean;
  kind: "prompt" | "confirm" | "select";
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger: boolean;
  value: string;
  placeholder: string;
  error: string;
  options: Array<{ label: string; value: string }>;
}

interface ToastItem {
  id: number;
  kind: "info" | "error" | "success";
  message: string;
}

const state = reactive({
  treeViewPanelVisible: preferences.treeViewPanelVisible.value,
  tasksPanelCollapsed: true,
  previewPanelVisible: preferences.previewPanelVisible.value,
  settingsDialogOpen: false,
  advancedSearchDialogOpen: false,
  contextMenu: {
    open: false,
    x: 0,
    y: 0,
    entry: null as VirtualFileEntry | null,
  },
  notice: {
    kind: "info" as "info" | "error" | "success",
    message: "",
  },
  tooltip: {
    open: false,
    label: "",
    anchorEl: null as HTMLElement | null,
  },
  toasts: [] as ToastItem[],
  dialog: {
    open: false,
    kind: "prompt",
    title: "",
    message: "",
    confirmLabel: "Confirm",
    cancelLabel: "Cancel",
    danger: false,
    value: "",
    placeholder: "",
    error: "",
    options: [],
  } as PromptDialogState,
});

let dialogResolver: ((value: string | boolean | null) => void) | null = null;
let nextToastId = 1;
const toastTimers = new Map<number, ReturnType<typeof window.setTimeout>>();

function toggleTreeViewPanel(): void {
  setTreeViewPanelVisible(!state.treeViewPanelVisible);
}

function setTreeViewPanelVisible(visible: boolean): void {
  state.treeViewPanelVisible = visible;
  preferences.setTreeViewPanelVisible(visible);
}

function toggleTasksPanel(): void {
  state.tasksPanelCollapsed = !state.tasksPanelCollapsed;
}

function setTasksPanelCollapsed(collapsed: boolean): void {
  state.tasksPanelCollapsed = collapsed;
}

function togglePreviewPanel(): void {
  setPreviewPanelVisible(!state.previewPanelVisible);
}

function setPreviewPanelVisible(visible: boolean): void {
  state.previewPanelVisible = visible;
  preferences.setPreviewPanelVisible(visible);
}

function openSettingsDialog(): void {
  state.settingsDialogOpen = true;
  hideTooltip();
}

function closeSettingsDialog(): void {
  state.settingsDialogOpen = false;
  hideTooltip();
}

function openAdvancedSearchDialog(): void {
  state.advancedSearchDialogOpen = true;
  hideTooltip();
}

function closeAdvancedSearchDialog(): void {
  state.advancedSearchDialogOpen = false;
  hideTooltip();
}

function openContextMenu(entry: VirtualFileEntry, x: number, y: number): void {
  state.contextMenu.open = true;
  state.contextMenu.entry = entry;
  state.contextMenu.x = x;
  state.contextMenu.y = y;
  hideTooltip();
}

function closeContextMenu(): void {
  state.contextMenu.open = false;
  state.contextMenu.entry = null;
}

function showTooltip(label: string, target: HTMLElement): void {
  state.tooltip.open = true;
  state.tooltip.label = label;
  state.tooltip.anchorEl = target;
}

function hideTooltip(target?: HTMLElement | null): void {
  if (target && state.tooltip.anchorEl && state.tooltip.anchorEl !== target) {
    return;
  }

  state.tooltip.open = false;
  state.tooltip.label = "";
  state.tooltip.anchorEl = null;
}

function dismissToast(id: number): void {
  state.toasts = state.toasts.filter((toast) => toast.id !== id);
  const timer = toastTimers.get(id);
  if (timer) {
    window.clearTimeout(timer);
    toastTimers.delete(id);
  }
}

function pushToast(
  message: string,
  kind: "info" | "error" | "success" = "info",
  durationMs = 2800,
): number {
  const id = nextToastId++;
  state.toasts = [...state.toasts, { id, kind, message }];
  const timer = window.setTimeout(() => {
    dismissToast(id);
  }, durationMs);
  toastTimers.set(id, timer);
  return id;
}

function setNotice(
  message: string,
  kind: "info" | "error" | "success" = "info",
  options: { toast?: boolean } = {},
): void {
  state.notice.message = message;
  state.notice.kind = kind;
  if (message && options.toast !== false) {
    pushToast(message, kind);
  }
}

function clearNotice(): void {
  state.notice.message = "";
}

function closeDialog(result: string | boolean | null = null): void {
  state.dialog.open = false;
  state.dialog.error = "";
  state.dialog.options = [];
  hideTooltip();
  if (dialogResolver) {
    const resolve = dialogResolver;
    dialogResolver = null;
    resolve(result);
  }
}

function openPromptDialog(options: {
  title: string;
  message: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}): Promise<string | null> {
  state.dialog.open = true;
  state.dialog.kind = "prompt";
  state.dialog.title = options.title;
  state.dialog.message = options.message;
  state.dialog.confirmLabel = options.confirmLabel ?? "Confirm";
  state.dialog.cancelLabel = options.cancelLabel ?? "Cancel";
  state.dialog.danger = options.danger ?? false;
  state.dialog.value = options.initialValue ?? "";
  state.dialog.placeholder = options.placeholder ?? "";
  state.dialog.error = "";
  state.dialog.options = [];

  return new Promise((resolve) => {
    dialogResolver = (value) => resolve((value as string | null) ?? null);
  });
}

function openSelectDialog(options: {
  title: string;
  message: string;
  initialValue?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  options: Array<{ label: string; value: string }>;
}): Promise<string | null> {
  state.dialog.open = true;
  state.dialog.kind = "select";
  state.dialog.title = options.title;
  state.dialog.message = options.message;
  state.dialog.confirmLabel = options.confirmLabel ?? "Confirm";
  state.dialog.cancelLabel = options.cancelLabel ?? "Cancel";
  state.dialog.danger = options.danger ?? false;
  state.dialog.options = options.options;
  state.dialog.value = options.initialValue ?? options.options[0]?.value ?? "";
  state.dialog.placeholder = "";
  state.dialog.error = "";

  return new Promise((resolve) => {
    dialogResolver = (value) => resolve((value as string | null) ?? null);
  });
}

function openConfirmDialog(options: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  state.dialog.open = true;
  state.dialog.kind = "confirm";
  state.dialog.title = options.title;
  state.dialog.message = options.message;
  state.dialog.confirmLabel = options.confirmLabel ?? "Confirm";
  state.dialog.cancelLabel = options.cancelLabel ?? "Cancel";
  state.dialog.danger = options.danger ?? false;
  state.dialog.value = "";
  state.dialog.placeholder = "";
  state.dialog.error = "";
  state.dialog.options = [];

  return new Promise((resolve) => {
    dialogResolver = (value) => resolve(Boolean(value));
  });
}

function setDialogValue(value: string): void {
  state.dialog.value = value;
}

function setDialogError(message: string): void {
  state.dialog.error = message;
}

function clearDialogError(): void {
  state.dialog.error = "";
}

export function useUiStore() {
  return {
    state: readonly(state),
    ...toRefs(state),
    toggleTreeViewPanel,
    setTreeViewPanelVisible,
    toggleTasksPanel,
    setTasksPanelCollapsed,
    togglePreviewPanel,
    setPreviewPanelVisible,
    openSettingsDialog,
    closeSettingsDialog,
    openAdvancedSearchDialog,
    closeAdvancedSearchDialog,
    openContextMenu,
    closeContextMenu,
    showTooltip,
    hideTooltip,
    pushToast,
    dismissToast,
    setNotice,
    clearNotice,
    openPromptDialog,
    openSelectDialog,
    openConfirmDialog,
    closeDialog,
    setDialogValue,
    setDialogError,
    clearDialogError,
  };
}
