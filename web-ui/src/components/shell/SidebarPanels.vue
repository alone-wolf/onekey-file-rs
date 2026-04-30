<script setup lang="ts">
import TreeViewPanel from "@/components/tree-view/TreeViewPanel.vue";
import { useUiStore } from "@/stores/ui";

const ui = useUiStore();
</script>

<template>
  <aside v-if="ui.treeViewPanelVisible.value" class="sidebar-column">
    <TreeViewPanel />
  </aside>
</template>
