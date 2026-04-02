<script setup lang="ts">
import { computed } from "vue";
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import FileTypeIcon from "@/components/files/FileTypeIcon.vue";
import { useFilesStore } from "@/stores/files";
import { useNavigationStore } from "@/stores/navigation";
import type { FileEntry } from "@/types/api";

const props = defineProps<{
  path: string;
  label: string;
}>();

const files = useFilesStore();
const navigation = useNavigationStore();

const isExpanded = computed(() => files.directoryExpanded.value.has(props.path));
const isActive = computed(() => files.currentPath.value === props.path);
const childDirectories = computed(() =>
  Array.from(files.directoryCache.value.get(props.path) || [])
    .filter((entry): entry is FileEntry => entry.file_type === "directory")
    .filter((entry) => files.showHidden.value || !entry.name.startsWith("."))
    .sort((left, right) => left.name.localeCompare(right.name)),
);

function displayPathLabel(label: string, path: string): string {
  if (label === path) {
    const parts = path.split("/").filter(Boolean);
    return parts.at(-1) || path || "/";
  }
  return label;
}

async function handleToggleClick(event: MouseEvent): Promise<void> {
  event.stopPropagation();
  if (isExpanded.value) {
    files.collapseDirectory(props.path);
    return;
  }

  await files.expandDirectory(props.path);
}

async function handleLabelClick(): Promise<void> {
  await navigation.navigateToPath(props.path);
}
</script>

<template>
  <li class="tree-view-item">
    <div class="tree-view-row">
      <button
        class="tree-toggle"
        :class="{ 'is-expanded': isExpanded }"
        type="button"
        :aria-label="`${isExpanded ? 'Collapse' : 'Expand'} ${displayPathLabel(props.label, props.path)}`"
        :aria-expanded="isExpanded ? 'true' : 'false'"
        @click="handleToggleClick"
      >
        <ActionIcon class="tree-toggle-icon" name="chevron" />
      </button>

      <button
        class="tree-view-label"
        :class="{ active: isActive }"
        type="button"
        :title="props.path"
        @click="handleLabelClick"
      >
        <span class="tree-view-badge" aria-hidden="true">
          <FileTypeIcon name="folder" />
        </span>
        <span class="tree-view-label-text">{{ displayPathLabel(props.label, props.path) }}</span>
      </button>
    </div>

    <ul v-if="isExpanded && childDirectories.length > 0" class="tree-view-list tree-view-children">
      <TreeViewNode
        v-for="child in childDirectories"
        :key="child.path"
        :label="child.name"
        :path="child.path"
      />
    </ul>
  </li>
</template>
