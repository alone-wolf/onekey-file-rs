<script setup lang="ts">
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import { useFilesStore } from "@/stores/files";
import { useUiStore } from "@/stores/ui";
import TreeView from "./TreeView.vue";

const ui = useUiStore();
const files = useFilesStore();

async function handleRefreshClick(): Promise<void> {
  if (!files.currentPath.value) {
    return;
  }

  await files.openPath(files.currentPath.value);
  await files.ensureDirectoryLoaded(files.currentPath.value, { force: true });
}
</script>

<template>
  <section
    class="panel-card sidebar-panel sidebar-section"
    :class="{ 'sidebar-panel--collapsed': ui.treeViewPanelCollapsed.value }"
  >
    <div class="section-header sidebar-section-header">
      <div class="section-title-group">
        <button class="panel-toggle section-title-button" type="button" @click="ui.toggleTreeViewPanel()">
          <span>Tree View</span>
        </button>
        <span v-if="files.treeViewStatus.value" class="panel-meta">{{ files.treeViewStatus.value }}</span>
      </div>
      <div class="section-header-actions">
        <TooltipAnchor label="Refresh Folder" :disabled="!files.currentPath.value">
          <button
            class="icon-button"
            type="button"
            aria-label="Refresh Folder"
            :disabled="!files.currentPath.value"
            @click="handleRefreshClick"
          >
            <ActionIcon name="refresh" />
          </button>
        </TooltipAnchor>
      </div>
    </div>

    <div v-if="!ui.treeViewPanelCollapsed.value" class="sidebar-section-body">
      <TreeView />
    </div>
  </section>
</template>
