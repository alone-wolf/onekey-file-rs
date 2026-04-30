<script setup lang="ts">
import type { FileIconName } from "@/lib/file-icons";
import type { FilesHomeItem } from "@/types/resources";
import FileTypeIcon from "./FileTypeIcon.vue";

const props = defineProps<{
  items: FilesHomeItem[];
  emptyCopy?: string;
}>();

const emit = defineEmits<{
  open: [item: FilesHomeItem];
}>();

function iconName(item: FilesHomeItem): FileIconName {
  return item.kind === "agent" ? "file" : "folder";
}
</script>

<template>
  <div class="files-home-view">
    <p v-if="props.items.length === 0" class="empty-note files-home-empty">
      {{ props.emptyCopy || "No items available." }}
    </p>

    <div v-else class="files-home-grid">
      <button
        v-for="item in props.items"
        :key="item.id"
        class="files-home-item"
        :class="{ 'is-disabled': item.disabled }"
        type="button"
        :disabled="item.disabled"
        :title="item.description"
        @dblclick="emit('open', item)"
        @keyup.enter="emit('open', item)"
      >
        <span class="files-home-item-icon" aria-hidden="true">
          <FileTypeIcon :name="iconName(item)" />
        </span>
        <span class="files-home-item-copy">
          <span class="files-home-item-header">
            <strong class="files-home-item-title">{{ item.label }}</strong>
            <span v-if="item.kind === 'agent'" class="panel-meta">
              {{ item.online ? "online" : "offline" }}
            </span>
            <span v-else-if="item.readonly" class="panel-meta">readonly</span>
          </span>
          <span class="files-home-item-description">{{ item.description }}</span>
          <span v-if="item.meta" class="panel-meta">{{ item.meta }}</span>
        </span>
      </button>
    </div>
  </div>
</template>
