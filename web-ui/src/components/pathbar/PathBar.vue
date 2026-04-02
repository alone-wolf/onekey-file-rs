<script setup lang="ts">
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import DirectoryFilterInput from "@/components/files/DirectoryFilterInput.vue";
import { useFilesStore } from "@/stores/files";
import { useNavigationStore } from "@/stores/navigation";
import Breadcrumbs from "./Breadcrumbs.vue";
import PathInput from "./PathInput.vue";

const files = useFilesStore();
const navigation = useNavigationStore();

async function handleNavigate(path: string): Promise<void> {
  if (path === files.currentPath.value) {
    return;
  }

  await navigation.navigateToPath(path);
}

function handleBlur(): void {
  window.setTimeout(() => {
    if (navigation.mode.value !== "edit" || navigation.submitting.value) {
      return;
    }

    navigation.exitPathBarEditMode();
  }, 0);
}
</script>

<template>
  <section class="panel-card pathbar-card">
    <div class="pathbar-stack">
      <p class="eyebrow">Current Path</p>
      <div class="pathbar-shell" aria-label="Current path">
        <TooltipAnchor label="Up" :disabled="!files.parentPath.value || files.currentPath.value === '/'">
          <button
            class="icon-button"
            type="button"
            aria-label="Up"
            :disabled="!files.parentPath.value || files.currentPath.value === '/'"
            @click="navigation.openParentDirectory()"
          >
            <ActionIcon name="up" />
          </button>
        </TooltipAnchor>

        <PathInput
          v-if="navigation.mode.value === 'edit'"
          :error="navigation.error.value"
          :model-value="navigation.draftPath.value"
          :submitting="navigation.submitting.value"
          @blur="handleBlur"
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
          <TooltipAnchor label="Copy">
            <button class="icon-button" type="button" aria-label="Copy" @click="navigation.copyCurrentPath()">
              <ActionIcon name="copy" />
            </button>
          </TooltipAnchor>
          <TooltipAnchor label="Edit">
            <button
              class="icon-button"
              type="button"
              aria-label="Edit"
              @click="navigation.enterPathBarEditMode()"
            >
              <ActionIcon name="edit" />
            </button>
          </TooltipAnchor>
        </div>

        <DirectoryFilterInput
          :model-value="files.filterQuery.value"
          @update:model-value="files.setFilterQuery"
        />
      </div>
      <p v-if="navigation.error.value" class="inline-error">{{ navigation.error.value }}</p>
    </div>
  </section>
</template>
