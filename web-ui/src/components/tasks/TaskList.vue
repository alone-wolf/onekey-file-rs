<script setup lang="ts">
import type { TaskGroup } from "@/lib/tasks-panel";
import type { TaskItem } from "@/types/tasks-panel";
import TaskRow from "./TaskRow.vue";

const props = defineProps<{
  tasks: TaskItem[];
  groups: TaskGroup[];
  selectedTaskId?: string | null;
}>();

const emit = defineEmits<{
  select: [taskId: string];
}>();
</script>

<template>
  <ul class="task-list-vue">
    <li v-for="group in props.groups" :key="group.key" class="task-group">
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
    <li v-if="props.tasks.length === 0" class="empty-note">No tasks yet.</li>
  </ul>
</template>
