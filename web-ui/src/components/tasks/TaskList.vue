<script setup lang="ts">
import { computed } from "vue";
import type { IsoDateTime } from "@/types/api";
import TaskRow from "./TaskRow.vue";

const props = defineProps<{
  tasks: Array<{
    task_id: string;
    agent_id: string;
    kind: string;
    status: string;
    path: string | null;
    message: string | null;
    result?: unknown;
    updated_at: IsoDateTime;
  }>;
  selectedTaskId?: string | null;
}>();

const emit = defineEmits<{
  select: [taskId: string];
}>();

const groupedTasks = computed(() => {
  const groups = [
    {
      key: "active",
      title: "Active",
      items: props.tasks.filter((task) => ["running", "accepted"].includes(task.status)),
    },
    {
      key: "failed",
      title: "Failed",
      items: props.tasks.filter((task) => task.status === "failed"),
    },
    {
      key: "completed",
      title: "Recent",
      items: props.tasks.filter((task) => task.status === "completed"),
    },
    {
      key: "cancelled",
      title: "Cancelled",
      items: props.tasks.filter((task) => task.status === "cancelled"),
    },
  ];

  return groups.filter((group) => group.items.length > 0);
});
</script>

<template>
  <ul class="task-list-vue">
    <li v-for="group in groupedTasks" :key="group.key" class="task-group">
      <div class="task-group-header">
        <strong>{{ group.title }}</strong>
        <span>{{ group.items.length }}</span>
      </div>
      <ul class="task-group-list">
        <TaskRow
          v-for="task in group.items"
          :key="task.task_id"
          :selected="task.task_id === props.selectedTaskId"
          :task="task"
          @select="emit('select', $event)"
        />
      </ul>
    </li>
    <li v-if="tasks.length === 0" class="empty-note">No tasks yet.</li>
  </ul>
</template>
