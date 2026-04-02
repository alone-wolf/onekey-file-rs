<script setup lang="ts">
import type { FileEntry } from "@/types/api";
import { useFilesStore } from "@/stores/files";
import { useNavigationStore } from "@/stores/navigation";
import { useUiStore } from "@/stores/ui";
import FilesTableRow from "./FilesTableRow.vue";

defineProps<{
  entries: FileEntry[];
}>();

const files = useFilesStore();
const navigation = useNavigationStore();
const ui = useUiStore();

function handleSelect(path: string): void {
  files.togglePathSelection(path);
}

async function handleOpen(entry: FileEntry): Promise<void> {
  if (entry.file_type === "directory") {
    await navigation.navigateToPath(entry.path);
  }
}

function handleContext(entry: FileEntry, event: MouseEvent): void {
  files.setSelectedPaths([entry.path]);
  ui.openContextMenu(entry, event.clientX, event.clientY);
}
</script>

<template>
  <div class="table-shell">
    <table class="placeholder-table">
      <thead>
        <tr>
          <th></th>
          <th>
            <button class="sort-button" type="button" @click="files.setSort('name')">Name</button>
          </th>
          <th>
            <button class="sort-button" type="button" @click="files.setSort('file_type')">
              Type
            </button>
          </th>
          <th>
            <button class="sort-button" type="button" @click="files.setSort('size')">Size</button>
          </th>
          <th>
            <button class="sort-button" type="button" @click="files.setSort('modified_at')">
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
          :selected="files.selectedPaths.value.includes(entry.path)"
          @context="handleContext"
          @open="handleOpen"
          @select="handleSelect"
        />

        <tr v-if="entries.length === 0">
          <td colspan="5" class="empty-cell">No files match the current directory view.</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
