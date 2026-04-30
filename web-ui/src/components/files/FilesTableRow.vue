<script setup lang="ts">
import { formatApiDateValue } from "@/lib/datetime";
import { formatFileSize } from "@/lib/filesize";
import { resolveFileIcon } from "@/lib/file-icons";
import type { VirtualFileEntry } from "@/types/resources";
import FileTypeIcon from "./FileTypeIcon.vue";

const props = defineProps<{
  entry: VirtualFileEntry;
  selected: boolean;
}>();

const emit = defineEmits<{
  select: [path: string, event: MouseEvent];
  toggle: [path: string, event: MouseEvent];
  open: [entry: VirtualFileEntry];
  context: [entry: VirtualFileEntry, event: MouseEvent];
}>();

function formatModifiedAt(value: VirtualFileEntry["modified_at"]): string {
  return formatApiDateValue(value);
}

function formatSize(entry: VirtualFileEntry): string {
  if (entry.file_type === "directory") {
    return "—";
  }

  return formatFileSize(entry.size);
}

function isSelectionControlTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest("input, label, button, a"));
}

function handleTouchEnd(event: TouchEvent): void {
  if (isSelectionControlTarget(event.target)) {
    return;
  }

  event.preventDefault();
  emit("open", props.entry);
}
</script>

<template>
  <tr
    class="file-row"
    :class="{ selected: props.selected }"
    @click="emit('select', props.entry.path, $event)"
    @contextmenu.prevent="emit('context', props.entry, $event)"
    @dblclick="emit('open', props.entry)"
    @touchend="handleTouchEnd"
  >
    <td class="checkbox-col">
      <input
        type="checkbox"
        :checked="props.selected"
        :aria-label="`Select ${props.entry.name}`"
        @click.stop="emit('toggle', props.entry.path, $event)"
      />
    </td>
    <td>
      <div class="file-name-cell">
        <FileTypeIcon :name="resolveFileIcon(props.entry)" />
        <span class="file-name-label">{{ props.entry.name }}</span>
      </div>
    </td>
    <td>{{ props.entry.file_type }}</td>
    <td>{{ formatSize(props.entry) }}</td>
    <td>{{ formatModifiedAt(props.entry.modified_at) }}</td>
  </tr>
</template>
