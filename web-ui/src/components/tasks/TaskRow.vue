<script setup lang="ts">
import { formatApiDateValue } from "@/lib/datetime";
const props = defineProps<{
  task: {
    task_id: string;
    agent_id: string;
    kind: string;
    status: string;
    path: string | null;
    message: string | null;
    result?: unknown;
    updated_at: string;
  };
  selected?: boolean;
}>();

const emit = defineEmits<{
  select: [taskId: string];
}>();

function formatKind(value: string): string {
  return value
    .split(".")
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

function summarizeResult(result: unknown): string {
  if (!result) {
    return "";
  }

  if (typeof result === "string") {
    return result;
  }

  if (typeof result === "object") {
    const pairs = Object.entries(result as Record<string, unknown>).slice(0, 2);
    return pairs
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join(" • ");
  }

  return String(result);
}

function formatUpdatedAt(value: typeof props.task.updated_at): string {
  return formatApiDateValue(value, "en", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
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
          <strong>{{ formatKind(props.task.kind) }}</strong>
          <span class="task-agent-chip">{{ props.task.agent_id || "server" }}</span>
        </div>
        <span class="task-primary-copy">{{ props.task.path || props.task.message || "No path" }}</span>
        <span v-if="props.task.message && props.task.message !== props.task.path" class="task-secondary-copy">
          {{ props.task.message }}
        </span>
        <span v-else-if="summarizeResult(props.task.result)" class="task-secondary-copy">
          {{ summarizeResult(props.task.result) }}
        </span>
      </div>
      <div class="task-meta">
        <span class="task-status-pill" :class="`status-${props.task.status}`">{{ props.task.status }}</span>
        <small>{{ formatUpdatedAt(props.task.updated_at) }}</small>
        <small class="task-id-copy">{{ props.task.task_id }}</small>
      </div>
    </button>
  </li>
</template>
