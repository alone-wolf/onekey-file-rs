import { computed, ref, watch } from "vue";
import { groupTasksForDisplay } from "@/lib/tasks-panel";
import { useTasksStore } from "@/stores/tasks";

export function useTasksPanel() {
  const tasks = useTasksStore();
  const selectedTaskId = ref<string | null>(null);

  const groupedTasks = computed(() => groupTasksForDisplay(tasks.sortedTasks.value));
  const currentTask = computed(
    () => tasks.sortedTasks.value.find((task) => task.task_id === selectedTaskId.value) ?? null,
  );
  const summary = computed(() => `${tasks.activeTaskCount.value} active • ${tasks.taskCount.value} total`);

  watch(
    () => tasks.sortedTasks.value,
    (nextTasks) => {
      if (nextTasks.length === 0) {
        selectedTaskId.value = null;
        return;
      }

      if (!nextTasks.some((task) => task.task_id === selectedTaskId.value)) {
        selectedTaskId.value = nextTasks[0]?.task_id ?? null;
      }
    },
    { immediate: true },
  );

  function selectTask(taskId: string): void {
    selectedTaskId.value = taskId;
  }

  return {
    selectedTaskId,
    groupedTasks,
    currentTask,
    summary,
    selectTask,
  };
}
