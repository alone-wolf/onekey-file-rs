<script setup lang="ts">
import { computed } from "vue";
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
      <div class="panel-header">
        <div>
          <h2 class="panel-heading">Files</h2>
          <p class="panel-copy">Directories first, then files. Double-click a folder to open.</p>
        </div>
        <span class="panel-meta">{{ selectionSummary }}</span>
      </div>

      <div class="inline-error" v-if="files.error.value">{{ files.error.value }}</div>
      <div
        v-if="ui.notice.value.message"
        class="inline-notice"
        :class="`notice-${ui.notice.value.kind}`"
      >
        {{ ui.notice.value.message }}
      </div>

      <FilesTable :entries="files.visibleEntries.value" />
    </section>
    <PreviewPanel v-if="ui.previewPanelVisible.value" />
    <ContextMenu />
  </section>
</template>
