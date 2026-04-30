<script setup lang="ts">
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import { useTasksPanel } from "@/composables/useTasksPanel";
import TaskList from "@/components/tasks/TaskList.vue";
import TaskDetailPanel from "@/components/tasks/TaskDetailPanel.vue";
import { useTasksStore } from "@/stores/tasks";
import { useUiStore } from "@/stores/ui";

const tasks = useTasksStore();
const ui = useUiStore();
const panel = useTasksPanel();
</script>

<template>
  <Transition name="tasks-drawer">
    <div
      v-if="!ui.tasksPanelCollapsed.value"
      class="tasks-overlay"
      @click="ui.setTasksPanelCollapsed(true)"
    >
      <div class="tasks-overlay-backdrop" />
      <section class="panel-card tasks-floating-panel" @click.stop>
        <div class="panel-header">
          <div>
            <h2 class="panel-heading">Tasks</h2>
            <p class="panel-copy">{{ panel.summary.value }}</p>
          </div>
          <TooltipAnchor label="Hide">
            <button
              class="icon-button"
              type="button"
              aria-label="Hide"
              @click="ui.setTasksPanelCollapsed(true)"
            >
              <ActionIcon name="hide" />
            </button>
          </TooltipAnchor>
        </div>
        <TaskList
          :selected-task-id="panel.selectedTaskId.value"
          :groups="panel.groupedTasks.value"
          :tasks="tasks.sortedTasks.value"
          @select="panel.selectTask"
        />
        <TaskDetailPanel v-if="panel.currentTask.value" :task="panel.currentTask.value" />
      </section>
    </div>
  </Transition>
</template>
