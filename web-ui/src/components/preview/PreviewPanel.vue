<script setup lang="ts">
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import { computed } from "vue";
import { useFileActions } from "@/composables/useFileActions";
import { useFilesStore } from "@/stores/files";
import { useUiStore } from "@/stores/ui";

const files = useFilesStore();
const actions = useFileActions();
const ui = useUiStore();

const currentEntry = computed(() => actions.previewState.entry || actions.selectedEntry.value);
</script>

<template>
  <aside class="panel-card preview-panel">
    <div class="panel-header">
      <div>
        <h2 class="panel-heading">Preview</h2>
        <p class="panel-copy">Selection details and lightweight preview.</p>
      </div>
      <TooltipAnchor label="Hide">
        <button
          class="icon-button preview-close-button"
          type="button"
          aria-label="Hide"
          @click="ui.setPreviewPanelVisible(false)"
        >
          <ActionIcon name="hide" />
        </button>
      </TooltipAnchor>
    </div>

    <div class="preview-placeholder">
      <p class="path-copy">{{ currentEntry?.path || files.currentPath.value || "No file selected" }}</p>

      <p v-if="actions.previewState.loading" class="path-copy">Loading preview…</p>
      <p v-else-if="actions.previewState.error" class="inline-error">
        {{ actions.previewState.error }}
      </p>
      <pre v-else-if="actions.previewState.kind === 'text'" class="preview-text">
{{ actions.previewState.text }}
      </pre>
      <img
        v-else-if="actions.previewState.kind === 'image' && actions.previewState.imageUrl"
        :src="actions.previewState.imageUrl"
        alt="Preview"
        class="preview-image"
      />
      <p v-else class="path-copy">Choose a file and click Preview, or use the context menu.</p>
    </div>
  </aside>
</template>
