<script setup lang="ts">
import { formatApiDateValue } from "@/lib/datetime";
import type { FileEntry } from "@/types/api";
import { resolveFileIcon } from "@/lib/file-icons";
import FileTypeIcon from "./FileTypeIcon.vue";

defineProps<{
  entry: FileEntry;
  selected: boolean;
}>();

const emit = defineEmits<{
  select: [path: string];
  open: [entry: FileEntry];
  context: [entry: FileEntry, event: MouseEvent];
}>();

function formatModifiedAt(value: FileEntry["modified_at"]): string {
  return formatApiDateValue(value);
}
</script>

<template>
  <tr
    class="file-row"
    :class="{ selected }"
    @click="emit('select', entry.path)"
    @contextmenu.prevent="emit('context', entry, $event)"
    @dblclick="emit('open', entry)"
  >
    <td>
      <button class="table-select" type="button" @click.stop="emit('select', entry.path)">
        {{ selected ? "●" : "○" }}
      </button>
    </td>
    <td>
      <div class="file-name-cell">
        <FileTypeIcon :name="resolveFileIcon(entry)" />
        <span class="file-name-label">{{ entry.name }}</span>
      </div>
    </td>
    <td>{{ entry.file_type }}</td>
    <td>{{ entry.size }}</td>
    <td>{{ formatModifiedAt(entry.modified_at) }}</td>
  </tr>
</template>
