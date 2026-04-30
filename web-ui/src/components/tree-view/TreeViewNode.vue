<script setup lang="ts">
import { computed } from "vue";
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import FileTypeIcon from "@/components/files/FileTypeIcon.vue";
import type { FileIconName } from "@/lib/file-icons";
import { useFilesStore } from "@/stores/files";
import { useNavigationStore } from "@/stores/navigation";
import { useResourcesStore } from "@/stores/resources";
import type { ResourceTreeNode, VirtualFileEntry } from "@/types/resources";

const props = defineProps<{
  node: ResourceTreeNode;
}>();

const files = useFilesStore();
const navigation = useNavigationStore();
const resources = useResourcesStore();

const childNodes = computed<ResourceTreeNode[]>(() => {
  if (props.node.kind === "agent") {
    return resources.getRootsByAgentId(props.node.agent_id).map((root) => ({
      kind: "managed_root" as const,
      id: `root:${root.root_id}`,
      label: root.display_name,
      path: root.virtual_path_prefix,
      agent_id: root.agent_id,
      root_id: root.root_id,
      readonly: root.readonly,
      online: resources.getAgentById(root.agent_id)?.status === "online",
      disabled: resources.getAgentById(root.agent_id)?.status !== "online",
      meta: root.alias,
    }));
  }

  return Array.from(files.directoryCache.value.get(props.node.path) || [])
    .filter((entry): entry is VirtualFileEntry => entry.file_type === "directory")
    .filter((entry) => files.showHidden.value || !entry.name.startsWith("."))
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((entry) => ({
      kind: "directory" as const,
      id: `dir:${entry.path}`,
      label: entry.name,
      path: entry.path,
      agent_id: entry.agent_id,
      root_id: entry.root_id,
      readonly: entry.readonly,
      online: true,
      disabled: false,
    }));
});

const expandKey = computed(() => (props.node.kind === "agent" ? `agent:${props.node.agent_id}` : props.node.path));
const nodePath = computed(() => props.node.path || expandKey.value);

const isExpanded = computed(() => {
  return files.directoryExpanded.value.has(expandKey.value);
});

const isActive = computed(() => files.currentPath.value === props.node.path);

async function handleToggleClick(event: MouseEvent): Promise<void> {
  event.stopPropagation();
  if (isExpanded.value) {
    files.collapseDirectory(expandKey.value);
    return;
  }
  await files.expandDirectory(expandKey.value);
}

async function handleLabelClick(): Promise<void> {
  if (props.node.kind === "agent") {
    await navigation.navigateToAgent(props.node.agent_id, { syncTree: false });
    return;
  }
  if (props.node.disabled) {
    return;
  }
  await navigation.navigateToPath(props.node.path, { syncTree: false });
}

function iconName(): FileIconName {
  if (props.node.kind === "agent") {
    return "file";
  }
  return "folder";
}
</script>

<template>
  <li class="tree-view-item">
    <div class="tree-view-row">
      <button
        class="tree-toggle"
        :class="{ 'is-expanded': isExpanded }"
        type="button"
        :aria-label="`${isExpanded ? 'Collapse' : 'Expand'} ${props.node.label}`"
        :aria-expanded="isExpanded ? 'true' : 'false'"
        :disabled="props.node.kind === 'directory' && childNodes.length === 0"
        @click="handleToggleClick"
      >
        <ActionIcon class="tree-toggle-icon" name="chevron" />
      </button>

      <button
        class="tree-view-label"
        :class="{ active: isActive, 'is-disabled': props.node.disabled }"
        :data-tree-path="nodePath"
        type="button"
        :title="props.node.path || props.node.label"
        :disabled="props.node.disabled"
        @click="handleLabelClick"
      >
        <span class="tree-view-badge" aria-hidden="true">
          <FileTypeIcon :name="iconName()" />
        </span>
        <span class="tree-view-label-text">{{ props.node.label }}</span>
        <span v-if="props.node.kind === 'managed_root' && props.node.readonly" class="panel-meta">readonly</span>
        <span v-else-if="props.node.kind === 'agent'" class="panel-meta">
          {{ props.node.online ? "online" : "offline" }}
        </span>
      </button>
    </div>

    <ul v-if="childNodes.length > 0 && isExpanded" class="tree-view-list tree-view-children">
      <TreeViewNode v-for="child in childNodes" :key="child.id" :node="child" />
    </ul>
  </li>
</template>
