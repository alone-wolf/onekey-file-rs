<script setup lang="ts">
import AdvancedSearchDialog from "@/components/dialogs/AdvancedSearchDialog.vue";
import DialogHost from "@/components/dialogs/DialogHost.vue";
import SettingsDialog from "@/components/dialogs/SettingsDialog.vue";
import MainWorkspace from "@/components/shell/MainWorkspace.vue";
import SidebarPanels from "@/components/shell/SidebarPanels.vue";
import TasksPanelShell from "@/components/tasks/TasksPanelShell.vue";
import { useNavigation } from "@/composables/useNavigation";
import { useTaskEvents } from "@/composables/useTaskEvents";
import { useUiStore } from "@/stores/ui";

const navigation = useNavigation();
const ui = useUiStore();
useTaskEvents();

void navigation.initialize().catch(() => {});
</script>

<template>
  <section class="manager-layout" :class="{ 'manager-layout--tree-hidden': !ui.treeViewPanelVisible.value }">
    <SidebarPanels />
    <MainWorkspace />
  </section>
  <TasksPanelShell />
  <DialogHost />
  <AdvancedSearchDialog />
  <SettingsDialog />
</template>
