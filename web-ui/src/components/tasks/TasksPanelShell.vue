<script setup lang="ts">
import { computed, ref, watch } from "vue";
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import { formatApiDateValue } from "@/lib/datetime";
import TaskList from "@/components/tasks/TaskList.vue";
import { useTasksStore } from "@/stores/tasks";
import { useUiStore } from "@/stores/ui";

const tasks = useTasksStore();
const ui = useUiStore();
const selectedTaskId = ref<string | null>(null);

const currentTask = computed(
  () => tasks.sortedTasks.value.find((task) => task.task_id === selectedTaskId.value) ?? null,
);

watch(
  () => tasks.sortedTasks.value,
  (nextTasks) => {
    if (nextTasks.length === 0) {
      selectedTaskId.value = null;
      return;
    }

    const hasSelection = nextTasks.some((task) => task.task_id === selectedTaskId.value);
    if (!hasSelection) {
      selectedTaskId.value = nextTasks[0]?.task_id ?? null;
    }
  },
  { immediate: true },
);

function handleSelectTask(taskId: string): void {
  selectedTaskId.value = taskId;
}

function formatKind(value: string): string {
  return value
    .split(".")
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

function formatUpdatedAt(value: NonNullable<typeof currentTask.value>["updated_at"]): string {
  return formatApiDateValue(value, "en", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTaskContent(value: unknown): string {
  if (value == null || value === "") {
    return "—";
  }

  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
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
            <p class="panel-copy">
              {{ tasks.activeTaskCount.value }} active • {{ tasks.taskCount.value }} total
            </p>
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
          :selected-task-id="selectedTaskId"
          :tasks="tasks.sortedTasks.value"
          @select="handleSelectTask"
        />
        <section v-if="currentTask" class="task-detail-card">
          <div class="task-detail-header">
            <strong>{{ formatKind(currentTask.kind) }}</strong>
            <span class="task-status-pill" :class="`status-${currentTask.status}`">
              {{ currentTask.status }}
            </span>
          </div>
          <dl class="task-detail-grid">
            <dt>Agent</dt>
            <dd>{{ currentTask.agent_id || "server" }}</dd>
            <dt>Updated</dt>
            <dd>{{ formatUpdatedAt(currentTask.updated_at) }}</dd>
            <dt>Task ID</dt>
            <dd>{{ currentTask.task_id }}</dd>
            <dt>Path</dt>
            <dd>{{ currentTask.path || "—" }}</dd>
          </dl>
          <div class="task-detail-section">
            <span class="task-detail-label">Message</span>
            <pre class="task-detail-content">{{ formatTaskContent(currentTask.message) }}</pre>
          </div>
          <div class="task-detail-section">
            <span class="task-detail-label">Result</span>
            <pre class="task-detail-content">{{ formatTaskContent(currentTask.result) }}</pre>
          </div>
        </section>
      </section>
    </div>
  </Transition>
</template>
