<script setup lang="ts">
import { ref } from "vue";
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import DirectoryFilterInput from "@/components/files/DirectoryFilterInput.vue";
import { buildAgentsHomePath } from "@/lib/virtual-path";
import { useFilesStore } from "@/stores/files";
import { useNavigationStore } from "@/stores/navigation";
import { useUiStore } from "@/stores/ui";
import Breadcrumbs from "./Breadcrumbs.vue";
import PathInput from "./PathInput.vue";

const files = useFilesStore();
const navigation = useNavigationStore();
const ui = useUiStore();
const pathbarEditRegion = ref<HTMLElement | null>(null);
const agentsHomePath = buildAgentsHomePath();

async function handleNavigate(path: string): Promise<void> {
  if (path === files.currentPath.value) {
    return;
  }

  await navigation.navigateToPath(path);
}

async function handleNavigateHome(): Promise<void> {
  if (files.currentPath.value === agentsHomePath) {
    return;
  }

  await navigation.navigateToPath(agentsHomePath);
}

function handleFocusOut(event: FocusEvent): void {
  window.setTimeout(() => {
    const nextTarget = event.relatedTarget instanceof Node ? event.relatedTarget : document.activeElement;
    if (nextTarget instanceof Node && pathbarEditRegion.value?.contains(nextTarget)) {
      return;
    }

    if (navigation.mode.value !== "edit" || navigation.submitting.value) {
      return;
    }

    navigation.exitPathBarEditMode();
  }, 0);
}
</script>

<template>
  <div class="pathbar-shell" aria-label="Current path">
    <TooltipAnchor label="Home" :disabled="files.currentPath.value === agentsHomePath">
      <button
        class="icon-button pathbar-action"
        type="button"
        aria-label="Home"
        :disabled="files.currentPath.value === agentsHomePath"
        @click="handleNavigateHome"
      >
        <ActionIcon name="home" />
      </button>
    </TooltipAnchor>

    <TooltipAnchor label="Up" :disabled="!files.parentPath.value">
      <button
        class="icon-button pathbar-action"
        type="button"
        aria-label="Up"
        :disabled="!files.parentPath.value"
        @click="navigation.openParentDirectory()"
      >
        <ActionIcon name="up" />
      </button>
    </TooltipAnchor>

    <div ref="pathbarEditRegion" class="pathbar-edit-region" @focusout="handleFocusOut">
      <PathInput
        v-if="navigation.mode.value === 'edit'"
        :error="navigation.error.value"
        :model-value="navigation.draftPath.value"
        :submitting="navigation.submitting.value"
        @cancel="navigation.exitPathBarEditMode()"
        @composition-end="navigation.isComposing.value = false"
        @composition-start="navigation.isComposing.value = true"
        @submit="navigation.submitPathBarDraft()"
        @update:model-value="navigation.draftPath.value = $event"
      />

      <Breadcrumbs
        v-else
        :breadcrumbs="navigation.breadcrumbs.value"
        :current-path="files.currentPath.value"
        @edit="navigation.enterPathBarEditMode()"
        @navigate="handleNavigate"
      />

      <div class="pathbar-inline-actions">
        <TooltipAnchor v-if="navigation.mode.value === 'edit'" label="Copy">
          <button
            class="icon-button pathbar-action"
            type="button"
            aria-label="Copy"
            @click="navigation.copyCurrentPath()"
          >
            <ActionIcon name="copy" />
          </button>
        </TooltipAnchor>
        <TooltipAnchor label="Advanced Search" :disabled="!files.currentLocation.value">
          <button
            class="icon-button pathbar-action"
            type="button"
            aria-label="Advanced Search"
            :disabled="!files.currentLocation.value"
            @click="files.currentLocation.value && ui.openAdvancedSearchDialog()"
          >
            <ActionIcon name="search-advanced" />
          </button>
        </TooltipAnchor>
      </div>
    </div>

    <DirectoryFilterInput
      :model-value="files.filterQuery.value"
      @update:model-value="files.setFilterQuery"
    />
  </div>
</template>
