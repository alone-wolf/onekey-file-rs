<script setup lang="ts">
import { computed } from "vue";
import { useContextMenu } from "@/composables/useContextMenu";
import { useFileActions } from "@/composables/useFileActions";
import { useUiStore } from "@/stores/ui";

useContextMenu();
const ui = useUiStore();
const actions = useFileActions();

const menuActions = computed(() => {
  const entry = ui.contextMenu.value.entry;
  if (!entry) {
    return [];
  }
  return actions.openContextActionsFor(entry);
});

async function handleAction(run: () => Promise<unknown>): Promise<void> {
  ui.closeContextMenu();
  await run();
}
</script>

<template>
  <teleport to="body">
    <div
      v-if="ui.contextMenu.value.open"
      class="context-menu"
      :style="{ left: `${ui.contextMenu.value.x}px`, top: `${ui.contextMenu.value.y}px` }"
    >
      <button
        v-for="action in menuActions"
        :key="action.key"
        class="text-button menu-button context-menu-item"
        type="button"
        :disabled="action.disabled"
        @click.stop="handleAction(action.run)"
      >
        {{ action.label }}
      </button>
    </div>
  </teleport>
</template>
