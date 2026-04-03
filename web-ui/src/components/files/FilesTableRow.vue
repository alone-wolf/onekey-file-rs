<script setup lang="ts">
import { formatApiDateValue } from "@/lib/datetime";
import { formatFileSize } from "@/lib/filesize";
import type { FileEntry } from "@/types/api";
import { resolveFileIcon } from "@/lib/file-icons";
import FileTypeIcon from "./FileTypeIcon.vue";

defineProps<{
  entry: FileEntry;
  selected: boolean;
}>();

const emit = defineEmits<{
  select: [path: string, event: MouseEvent];
  toggle: [path: string, event: MouseEvent];
  open: [entry: FileEntry];
  context: [entry: FileEntry, event: MouseEvent];
}>();

function formatModifiedAt(value: FileEntry["modified_at"]): string {
  return formatApiDateValue(value);
}

function formatSize(entry: FileEntry): string {
  if (entry.file_type === "directory") {
    return "—";
  }

  return formatFileSize(entry.size);
}
</script>

<template>
  <tr
    class="file-row"
    :class="{ selected }"
    @click="emit('select', entry.path, $event)"
    @contextmenu.prevent="emit('context', entry, $event)"
    @dblclick="emit('open', entry)"
  >
    <td class="checkbox-col">
      <input
        type="checkbox"
        :checked="selected"
        :aria-label="`Select ${entry.name}`"
        @click.stop="emit('toggle', entry.path, $event)"
      />
    </td>
    <td>
      <div class="file-name-cell">
        <FileTypeIcon :name="resolveFileIcon(entry)" />
        <span class="file-name-label">{{ entry.name }}</span>
      </div>
    </td>
    <td>{{ entry.file_type }}</td>
    <td>{{ formatSize(entry) }}</td>
    <td>{{ formatModifiedAt(entry.modified_at) }}</td>
  </tr>
</template>
