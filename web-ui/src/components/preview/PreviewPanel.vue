<script setup lang="ts">
import { computed } from "vue";
import { FileSearch } from "lucide-vue-next";
import { useFileActions } from "@/composables/useFileActions";
import { useFilesStore } from "@/stores/files";
import { formatApiDateValue } from "@/lib/datetime";
import { formatFileSize } from "@/lib/filesize";

const files = useFilesStore();
const actions = useFileActions();

const currentEntry = computed(() => actions.previewState.entry || actions.selectedEntry.value || null);
const currentEntrySize = computed(() =>
  currentEntry.value?.file_type === "directory" ? "—" : formatFileSize(currentEntry.value?.size),
);
const currentEntryModified = computed(() =>
  currentEntry.value ? formatApiDateValue(currentEntry.value.modified_at) : "—",
);
</script>

<template>
  <aside class="panel-card preview-panel">
    <div class="panel-header">
      <div>
        <h2 class="panel-heading">Preview</h2>
      </div>
    </div>

    <template v-if="currentEntry">
      <div class="preview-meta">
        <dl class="preview-kv">
          <dt>Name</dt>
          <dd>{{ currentEntry.name }}</dd>
          <dt>Type</dt>
          <dd>{{ currentEntry.file_type }}</dd>
          <dt>Size</dt>
          <dd>{{ currentEntrySize }}</dd>
          <dt>Modified</dt>
          <dd>{{ currentEntryModified }}</dd>
          <dt>Path</dt>
          <dd>{{ currentEntry.path }}</dd>
        </dl>
      </div>

      <div class="preview-body">
        <div
          v-if="actions.previewState.loading && actions.previewState.entry?.path === currentEntry.path"
          class="preview-placeholder"
        >
          Loading preview…
        </div>
        <div
          v-else-if="actions.previewState.error && actions.previewState.entry?.path === currentEntry.path"
          class="preview-error"
        >
          {{ actions.previewState.error }}
        </div>
        <pre
          v-else-if="actions.previewState.kind === 'text' && actions.previewState.entry?.path === currentEntry.path"
          class="preview-text"
        >
{{ actions.previewState.text }}
        </pre>
        <img
          v-else-if="
            actions.previewState.kind === 'image' &&
            actions.previewState.entry?.path === currentEntry.path &&
            actions.previewState.imageUrl
          "
          :src="actions.previewState.imageUrl"
          :alt="currentEntry.name"
          class="preview-image"
        />
        <div v-else class="preview-placeholder">
          {{
            actions.isPreviewable(currentEntry)
              ? "Use Preview to load this file."
              : "Preview is available for text files and common image formats."
          }}
        </div>
      </div>
    </template>
    <div v-else class="preview-body preview-body--empty">
      <div class="preview-placeholder preview-placeholder--empty">
        <div class="preview-empty-icon" aria-hidden="true">
          <FileSearch />
        </div>
        <p class="preview-empty-copy">
          Select a single file to inspect details or open a lightweight preview.
        </p>
      </div>
    </div>
  </aside>
</template>
