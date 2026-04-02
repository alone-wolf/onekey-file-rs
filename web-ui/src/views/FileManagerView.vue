<script setup lang="ts">
import DialogHost from "@/components/dialogs/DialogHost.vue";
import MainWorkspace from "@/components/shell/MainWorkspace.vue";
import SidebarPanels from "@/components/shell/SidebarPanels.vue";
import TasksPanelShell from "@/components/tasks/TasksPanelShell.vue";
import { useNavigation } from "@/composables/useNavigation";
import { useTaskEvents } from "@/composables/useTaskEvents";

const navigation = useNavigation();
useTaskEvents();

void navigation.initialize();
</script>

<template>
  <section class="manager-layout">
    <SidebarPanels />
    <MainWorkspace />
  </section>
  <TasksPanelShell />
  <DialogHost />
</template>
