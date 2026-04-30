<script setup lang="ts">
import { computed } from "vue";
import ActionBar from "@/components/actionbar/ActionBar.vue";
import ContextMenu from "@/components/files/ContextMenu.vue";
import PreviewPanel from "@/components/preview/PreviewPanel.vue";
import { formatApiDateValue } from "@/lib/datetime";
import { useFilesStore } from "@/stores/files";
import { useNavigationStore } from "@/stores/navigation";
import { useUiStore } from "@/stores/ui";
import type { FilesHomeItem } from "@/types/resources";
import FilesHomeView from "./FilesHomeView.vue";
import FilesTable from "./FilesTable.vue";

const files = useFilesStore();
const navigation = useNavigationStore();
const ui = useUiStore();

const selectionSummary = computed(() => {
  const itemCount = files.currentItemCount.value;
  const selectedCount = files.activeSelectedPaths.value.length;

  if (files.isHomeView.value || selectedCount === 0) {
    return `${itemCount} items`;
  }
  return `${itemCount} items • ${selectedCount} selected`;
});

const searchSummary = computed(() => {
  if (!files.searchMode.value) {
    return "";
  }

  const request = files.searchRequest.value;
  const parts = ["Search Results"];

  if (request.name?.trim()) {
    const labels = {
      contains: "contains",
      exact: "equals",
      prefix: "starts with",
      suffix: "ends with",
    } as const;
    parts.push(`${labels[request.name_match_mode]} "${request.name.trim()}"`);
  }

  if (request.file_types.length > 0) {
    parts.push(request.file_types.join(", "));
  }
  if (request.extensions.length > 0) {
    parts.push(`ext: ${request.extensions.join(", ")}`);
  }
  if (request.size_min != null || request.size_max != null) {
    parts.push(`size: ${request.size_min ?? 0}–${request.size_max ?? "∞"} B`);
  }
  if (request.modified_after || request.modified_before) {
    parts.push(
      `modified: ${request.modified_after ? formatApiDateValue(request.modified_after) : "…"} → ${
        request.modified_before ? formatApiDateValue(request.modified_before) : "…"
      }`,
    );
  }
  if (request.include_hidden) {
    parts.push("hidden included");
  }
  if (request.case_sensitive) {
    parts.push("case sensitive");
  }

  parts.push(request.recursive ? "recursive" : "current folder");
  parts.push(`${files.searchTotal.value} matches`);
  if (files.searchTruncated.value) {
    parts.push("truncated");
  }
  return parts.join(" · ");
});

async function handleOpenHomeItem(item: FilesHomeItem): Promise<void> {
  if (item.disabled) {
    return;
  }

  await navigation.navigateToPath(item.path);
}
</script>

<template>
  <section class="workspace-grid-shell" :class="{ 'workspace-grid-shell--preview-hidden': !ui.previewPanelVisible.value }">
    <section class="panel-card files-panel">
      <ActionBar />
      <div v-if="files.searchMode.value" class="search-results-header">
        <div class="search-results-copy">
          <strong class="search-results-title">{{ searchSummary }}</strong>
          <span class="panel-meta">
            {{ files.searchBasePath.value }} • {{ files.searchTookMs.value }} ms
          </span>
        </div>
        <div class="search-results-actions">
          <button class="text-button" type="button" @click="ui.openAdvancedSearchDialog()">Modify Search</button>
          <button class="text-button" type="button" @click="files.exitSearchMode()">Back to Folder</button>
        </div>
      </div>
      <FilesTable
        v-if="files.isDirectoryView.value"
        :entries="files.visibleEntries.value"
        :empty-copy="
          files.searchMode.value
            ? files.searchLoading.value
              ? 'Searching files…'
              : files.searchError.value || 'No results matched the current search conditions.'
            : 'No files match the current directory view.'
        "
      />
      <FilesHomeView
        v-else
        :items="files.homeEntries.value"
        :empty-copy="files.homeEmptyCopy.value"
        @open="handleOpenHomeItem"
      />
      <div class="files-panel-status">
        <span class="panel-meta">{{ selectionSummary }}</span>
      </div>
    </section>
    <PreviewPanel v-if="ui.previewPanelVisible.value" />
    <ContextMenu />
  </section>
</template>
