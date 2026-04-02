<script setup lang="ts">
import AgentsPanel from "@/components/agents/AgentsPanel.vue";
import { useTasksStore } from "@/stores/tasks";
import { useUiStore } from "@/stores/ui";
import TreeViewPanel from "@/components/tree-view/TreeViewPanel.vue";

const tasks = useTasksStore();
const ui = useUiStore();
</script>

<template>
  <aside class="sidebar-column">
    <AgentsPanel />
    <TreeViewPanel />
    <section class="panel-card sidebar-panel sidebar-panel--trigger">
      <button class="panel-toggle" type="button" @click="ui.toggleTasksPanel()">
        <span>Tasks</span>
        <span class="panel-meta">
          {{ tasks.activeTaskCount.value }} active • {{ tasks.taskCount.value }} total
        </span>
      </button>
    </section>
  </aside>
</template>
