<script setup lang="ts">
import {
  formatTaskKind,
  formatTaskUpdatedAt,
  getTaskAgentLabel,
  getTaskPrimaryCopy,
  getTaskSecondaryCopy,
  summarizeTransferProgress,
} from "@/lib/tasks-panel";
import type { TaskItem } from "@/types/tasks-panel";
const props = defineProps<{
  task: TaskItem;
  selected?: boolean;
}>();

const emit = defineEmits<{
  select: [taskId: string];
}>();
</script>

<template>
  <li>
    <button
      class="task-row task-row-button"
      :class="{ active: props.selected }"
      type="button"
      @click="emit('select', props.task.task_id)"
    >
      <div class="task-copy">
        <div class="task-title-row">
          <strong>{{ formatTaskKind(props.task.kind) }}</strong>
          <span class="task-agent-chip">
            {{ getTaskAgentLabel(props.task) }}
          </span>
        </div>
        <span class="task-primary-copy">
          {{ getTaskPrimaryCopy(props.task) }}
        </span>
        <span
          v-if="props.task.source_virtual_paths?.length"
          class="task-secondary-copy"
        >
          From {{ props.task.source_virtual_paths[0] }}
        </span>
        <span v-if="getTaskSecondaryCopy(props.task)" class="task-secondary-copy">
          {{ getTaskSecondaryCopy(props.task) }}
        </span>
        <span v-if="summarizeTransferProgress(props.task)" class="task-secondary-copy">
          {{ summarizeTransferProgress(props.task) }}
        </span>
      </div>
      <div class="task-meta">
        <span class="task-status-pill" :class="`status-${props.task.status}`">{{ props.task.status }}</span>
        <small>{{ formatTaskUpdatedAt(props.task.updated_at) }}</small>
        <small class="task-id-copy">{{ props.task.task_id }}</small>
      </div>
    </button>
  </li>
</template>
