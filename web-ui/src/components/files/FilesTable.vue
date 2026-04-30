<script setup lang="ts">
import { computed, ref } from "vue";
import { useFileActions } from "@/composables/useFileActions";
import { useFilesStore } from "@/stores/files";
import { useNavigationStore } from "@/stores/navigation";
import { useUiStore } from "@/stores/ui";
import type { VirtualFileEntry } from "@/types/resources";
import FilesTableRow from "./FilesTableRow.vue";

const props = defineProps<{
  entries: VirtualFileEntry[];
  emptyCopy?: string;
}>();

const files = useFilesStore();
const navigation = useNavigationStore();
const ui = useUiStore();
const actions = useFileActions();
const tableShell = ref<HTMLDivElement | null>(null);
const allVisibleSelected = computed(
  () =>
    props.entries.length > 0 &&
    props.entries.every((entry) => files.activeSelectedPaths.value.includes(entry.path)),
);

function focusTableShell(): void {
  tableShell.value?.focus({ preventScroll: true });
}

function applyRangeSelection(targetPath: string, options: { append?: boolean } = {}): boolean {
  const anchorPath = files.activeSelectionAnchorPath.value ?? files.activeSelectionFocusPath.value;
  const anchorIndex = anchorPath ? props.entries.findIndex((entry) => entry.path === anchorPath) : -1;
  const targetIndex = props.entries.findIndex((entry) => entry.path === targetPath);

  if (anchorIndex < 0 || targetIndex < 0) {
    return false;
  }

  const start = Math.min(anchorIndex, targetIndex);
  const end = Math.max(anchorIndex, targetIndex);
  const rangePaths = props.entries.slice(start, end + 1).map((entry) => entry.path);
  const nextPaths = options.append
    ? Array.from(new Set([...files.activeSelectedPaths.value, ...rangePaths]))
    : rangePaths;

  files.setSelectedPaths(nextPaths, {
    anchorPath,
    focusPath: targetPath,
  });
  focusTableShell();
  return true;
}

function handleSelect(path: string, event: MouseEvent): void {
  if (event.shiftKey) {
    if (applyRangeSelection(path, { append: event.metaKey || event.ctrlKey })) {
      return;
    }
  }

  if (event.metaKey || event.ctrlKey) {
    files.togglePathSelection(path);
    focusTableShell();
    return;
  }

  files.selectSinglePath(path);
  focusTableShell();
}

function handleToggle(path: string, event: MouseEvent): void {
  if (event.shiftKey) {
    handleSelect(path, event);
    return;
  }

  files.togglePathSelection(path);
  focusTableShell();
}

function handleToggleAll(event: Event): void {
  const checked = (event.target as HTMLInputElement).checked;
  files.setSelectedPaths(checked ? props.entries.map((entry) => entry.path) : [], {
    anchorPath: checked ? props.entries[0]?.path ?? null : null,
    focusPath: checked ? props.entries.at(-1)?.path ?? props.entries[0]?.path ?? null : null,
  });
  focusTableShell();
}

async function handleOpen(entry: VirtualFileEntry): Promise<void> {
  if (entry.file_type === "directory") {
    await navigation.navigateToPath(entry.path);
    return;
  }

  if (actions.isPreviewable(entry)) {
    await actions.openPreview(entry);
    return;
  }

  await actions.startDownload(entry);
}

function handleContext(entry: VirtualFileEntry, event: MouseEvent): void {
  if (!files.activeSelectedPaths.value.includes(entry.path)) {
    files.selectSinglePath(entry.path);
  }
  focusTableShell();
  ui.openContextMenu(entry, event.clientX, event.clientY);
}

function handleKeydown(event: KeyboardEvent): void {
  if (!event.shiftKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown") || props.entries.length === 0) {
    return;
  }

  const currentPath =
    files.activeSelectionFocusPath.value ??
    files.activeSelectionAnchorPath.value ??
    files.activeSelectedPaths.value.at(-1) ??
    props.entries[0]?.path;
  const currentIndex = currentPath ? props.entries.findIndex((entry) => entry.path === currentPath) : -1;
  if (currentIndex < 0) {
    return;
  }

  const delta = event.key === "ArrowDown" ? 1 : -1;
  const nextIndex = currentIndex + delta;
  if (nextIndex < 0 || nextIndex >= props.entries.length) {
    return;
  }

  event.preventDefault();
  applyRangeSelection(props.entries[nextIndex].path);
}
</script>

<template>
  <div
    ref="tableShell"
    class="table-shell"
    tabindex="0"
    @keydown="handleKeydown"
  >
    <table class="placeholder-table">
      <thead>
        <tr>
          <th class="checkbox-col">
            <input
              type="checkbox"
              aria-label="Select all"
              :checked="allVisibleSelected"
              @change="handleToggleAll"
            />
          </th>
          <th>
            <button class="text-button sort-button" type="button" @click="files.setSort('name')">Name</button>
          </th>
          <th>
            <button class="text-button sort-button" type="button" @click="files.setSort('file_type')">
              Type
            </button>
          </th>
          <th>
            <button class="text-button sort-button" type="button" @click="files.setSort('size')">Size</button>
          </th>
          <th>
            <button class="text-button sort-button" type="button" @click="files.setSort('modified_at')">
              Modified
            </button>
          </th>
        </tr>
      </thead>
      <tbody>
        <FilesTableRow
          v-for="entry in entries"
          :key="entry.path"
          :entry="entry"
          :selected="files.activeSelectedPaths.value.includes(entry.path)"
          @context="handleContext"
          @open="handleOpen"
          @select="handleSelect"
          @toggle="handleToggle"
        />

        <tr v-if="entries.length === 0">
          <td colspan="5" class="empty-cell">{{ props.emptyCopy || "No files match the current directory view." }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
