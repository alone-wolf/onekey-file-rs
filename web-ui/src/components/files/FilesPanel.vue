<script setup lang="ts">
import { computed } from "vue";
import ActionBar from "@/components/actionbar/ActionBar.vue";
import ContextMenu from "@/components/files/ContextMenu.vue";
import PreviewPanel from "@/components/preview/PreviewPanel.vue";
import { useFilesStore } from "@/stores/files";
import { useUiStore } from "@/stores/ui";
import FilesTable from "./FilesTable.vue";

const files = useFilesStore();
const ui = useUiStore();

const selectionSummary = computed(() => {
  const itemCount = files.visibleEntries.value.length;
  const selectedCount = files.selectedPaths.value.length;
  if (selectedCount === 0) {
    return `${itemCount} items • No selection`;
  }
  return `${itemCount} items • ${selectedCount} selected`;
});
</script>

<template>
  <section class="workspace-grid-shell" :class="{ 'workspace-grid-shell--preview-hidden': !ui.previewPanelVisible.value }">
    <section class="panel-card files-panel">
      <ActionBar />
      <FilesTable :entries="files.visibleEntries.value" />
      <div class="files-panel-status">
        <span class="panel-meta">{{ selectionSummary }}</span>
      </div>
    </section>
    <PreviewPanel v-if="ui.previewPanelVisible.value" />
    <ContextMenu />
  </section>
</template>
