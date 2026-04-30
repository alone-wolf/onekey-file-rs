<script setup lang="ts">
import { computed, ref } from "vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import { useFileActions } from "@/composables/useFileActions";
import { useFilesStore } from "@/stores/files";
import { useUiStore } from "@/stores/ui";
import ActionIcon from "./ActionIcon.vue";

const actions = useFileActions();
const files = useFilesStore();
const ui = useUiStore();
const uploadInput = ref<HTMLInputElement | null>(null);

const treeViewButtonLabel = computed(() =>
  ui.treeViewPanelVisible.value ? "Hide Tree View" : "Show Tree View",
);

function openUploadPicker(): void {
  uploadInput.value?.click();
}

async function handleUploadChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  await actions.uploadIntoCurrentDirectory(input.files);
  input.value = "";
}
</script>

<template>
  <div class="actionbar-card files-panel-toolbar">
    <div class="action-row">
      <div class="action-row-scroll">
        <div class="action-row-track">
          <div class="action-cluster">
            <div class="action-group">
              <TooltipAnchor :label="treeViewButtonLabel">
                <button
                  class="icon-button"
                  type="button"
                  :aria-label="treeViewButtonLabel"
                  :aria-pressed="ui.treeViewPanelVisible.value"
                  @click="ui.toggleTreeViewPanel()"
                >
                  <ActionIcon name="hide" />
                </button>
              </TooltipAnchor>
            </div>
          </div>

          <div class="action-cluster">
            <div class="action-group">
              <TooltipAnchor :label="files.showHidden.value ? 'Hide Hidden Files' : 'Show Hidden Files'">
                <button
                  class="icon-button"
                  type="button"
                  :aria-label="files.showHidden.value ? 'Hide Hidden Files' : 'Show Hidden Files'"
                  @click="files.toggleShowHidden()"
                >
                  <ActionIcon name="hidden" />
                </button>
              </TooltipAnchor>
            </div>
          </div>

          <div class="action-cluster">
            <div class="action-group">
              <TooltipAnchor label="Preview Selected File" :disabled="!actions.canPreview.value">
                <button
                  class="icon-button"
                  type="button"
                  aria-label="Preview Selected File"
                  :disabled="!actions.canPreview.value"
                  @click="actions.previewSelection()"
                >
                  <ActionIcon name="preview" />
                </button>
              </TooltipAnchor>
              <TooltipAnchor label="Calculate Hash" :disabled="!actions.canHash.value">
                <button
                  class="icon-button"
                  type="button"
                  aria-label="Calculate Hash"
                  :disabled="!actions.canHash.value"
                  @click="actions.hashSelection()"
                >
                  <ActionIcon name="hash" />
                </button>
              </TooltipAnchor>
            </div>
          </div>

          <div class="action-cluster">
            <div class="action-group">
              <TooltipAnchor
                :label="actions.unifiedDownloadTooltip.value"
                :disabled="!actions.canUnifiedDownload.value"
              >
                <button
                  class="icon-button"
                  type="button"
                  aria-label="Download"
                  :disabled="!actions.canUnifiedDownload.value"
                  @click="actions.downloadSelectionSmart()"
                >
                  <ActionIcon name="download" />
                </button>
              </TooltipAnchor>
              <TooltipAnchor label="Upload Files">
                <button
                  class="icon-button icon-button--primary"
                  type="button"
                  aria-label="Upload Files"
                  :disabled="!actions.canUpload.value"
                  @click="openUploadPicker()"
                >
                  <ActionIcon name="upload" />
                </button>
              </TooltipAnchor>
            </div>
          </div>

          <div class="action-cluster">
            <div class="action-group">
              <TooltipAnchor label="Create Folder">
                <button
                  class="icon-button"
                  type="button"
                  aria-label="Create Folder"
                  :disabled="!actions.canCreateFolder.value"
                  @click="actions.createFolder()"
                >
                  <ActionIcon name="new-folder" />
                </button>
              </TooltipAnchor>
              <TooltipAnchor label="Copy Selected Entry" :disabled="!actions.canCopy.value">
                <button
                  class="icon-button"
                  type="button"
                  aria-label="Copy Selected Entry"
                  :disabled="!actions.canCopy.value"
                  @click="actions.copySelection()"
                >
                  <ActionIcon name="copy" />
                </button>
              </TooltipAnchor>
              <TooltipAnchor label="Rename Selected Entry" :disabled="!actions.canRename.value">
                <button
                  class="icon-button"
                  type="button"
                  aria-label="Rename Selected Entry"
                  :disabled="!actions.canRename.value"
                  @click="actions.renameSelection()"
                >
                  <ActionIcon name="rename" />
                </button>
              </TooltipAnchor>
              <TooltipAnchor label="Move Selected Entry" :disabled="!actions.canMove.value">
                <button
                  class="icon-button"
                  type="button"
                  aria-label="Move Selected Entry"
                  :disabled="!actions.canMove.value"
                  @click="actions.moveSelection()"
                >
                  <ActionIcon name="move" />
                </button>
              </TooltipAnchor>
              <TooltipAnchor label="Delete Selected Entries" :disabled="!actions.canDelete.value">
                <button
                  class="icon-button icon-button--danger"
                  type="button"
                  aria-label="Delete Selected Entries"
                  :disabled="!actions.canDelete.value"
                  @click="actions.deleteSelection()"
                >
                  <ActionIcon name="delete" />
                </button>
              </TooltipAnchor>
            </div>
          </div>

          <div class="action-cluster">
            <div class="action-group">
              <TooltipAnchor label="Create Zip Archive" :disabled="!actions.canZip.value">
                <button
                  class="icon-button"
                  type="button"
                  aria-label="Create Zip Archive"
                  :disabled="!actions.canZip.value"
                  @click="actions.zipSelection()"
                >
                  <ActionIcon name="zip" />
                </button>
              </TooltipAnchor>
              <TooltipAnchor label="Extract Zip Archive" :disabled="!actions.canUnzip.value">
                <button
                  class="icon-button"
                  type="button"
                  aria-label="Extract Zip Archive"
                  :disabled="!actions.canUnzip.value"
                  @click="actions.unzipSelection()"
                >
                  <ActionIcon name="unzip" />
                </button>
              </TooltipAnchor>
            </div>
          </div>
        </div>
      </div>
      <div class="action-row-fixed">
        <div class="action-group">
          <TooltipAnchor :label="ui.previewPanelVisible.value ? 'Hide Preview' : 'Show Preview'">
            <button
              class="icon-button"
              type="button"
              :aria-label="ui.previewPanelVisible.value ? 'Hide Preview' : 'Show Preview'"
              @click="ui.togglePreviewPanel()"
            >
              <ActionIcon name="preview-panel" />
            </button>
          </TooltipAnchor>
        </div>
      </div>

      <input
        ref="uploadInput"
        hidden
        multiple
        :disabled="!actions.canUpload.value"
        type="file"
        @change="handleUploadChange"
      />
    </div>
  </div>
</template>
