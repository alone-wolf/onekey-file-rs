import { computed, reactive, readonly, toRefs } from "vue";
import type {
  TaskErrorPayload,
  TaskStatusPayload,
  TaskSummary,
  TransferProgressPayload,
} from "@/types/api";
import { listTasks } from "@/api/tasks";

interface TaskItem extends TaskSummary {
  bytesDone?: number;
  bytesTotal?: number | null;
}

const TASK_STATUS_PRIORITY: Record<string, number> = {
  running: 0,
  accepted: 1,
  failed: 2,
  completed: 3,
  cancelled: 4,
};

const state = reactive({
  items: new Map<string, TaskItem>(),
  loading: false,
  initialized: false,
});

function compareDateValues(left: string | null | undefined, right: string | null | undefined): number {
  const leftValue = left ? Date.parse(left) : 0;
  const rightValue = right ? Date.parse(right) : 0;
  return leftValue - rightValue;
}

function compareTasksForDisplay(left: TaskItem, right: TaskItem): number {
  const leftStatus = String(left?.status || "").toLowerCase();
  const rightStatus = String(right?.status || "").toLowerCase();
  const leftPriority = TASK_STATUS_PRIORITY[leftStatus] ?? Number.MAX_SAFE_INTEGER;
  const rightPriority = TASK_STATUS_PRIORITY[rightStatus] ?? Number.MAX_SAFE_INTEGER;
  if (leftPriority !== rightPriority) {
    return leftPriority - rightPriority;
  }

  const timeComparison = compareDateValues(left.updated_at, right.updated_at);
  if (timeComparison !== 0) {
    return -timeComparison;
  }

  return String(right.task_id).localeCompare(String(left.task_id));
}

function upsertTask(nextTask: TaskItem): void {
  const existing = state.items.get(nextTask.task_id) || ({} as TaskItem);
  state.items.set(nextTask.task_id, {
    ...existing,
    ...nextTask,
  });
}

async function loadTaskList(): Promise<void> {
  state.loading = true;
  try {
    const response = await listTasks();
    for (const task of response.tasks) {
      upsertTask(task);
    }
    state.initialized = true;
  } finally {
    state.loading = false;
  }
}

function applyTaskSummary(task: TaskSummary): void {
  upsertTask(task);
}

function applyTaskStatus(payload: TaskStatusPayload): void {
  upsertTask({
    task_id: payload.task_id,
    agent_id: state.items.get(payload.task_id)?.agent_id || "",
    kind: payload.kind,
    status: payload.status,
    path: payload.path,
    message: payload.message,
    result: payload.result,
    updated_at: payload.updated_at,
  });
}

function applyTaskError(payload: TaskErrorPayload): void {
  const taskId = payload.task_id || `error:${Date.now()}`;
  const existing = state.items.get(taskId);
  upsertTask({
    task_id: taskId,
    agent_id: existing?.agent_id || "",
    kind: existing?.kind || "task.error",
    status: "failed",
    path: existing?.path || null,
    message: payload.error.message,
    updated_at: new Date().toISOString(),
  });
}

function applyTransferProgress(payload: TransferProgressPayload): void {
  const existing = state.items.get(payload.task_id);
  upsertTask({
    task_id: payload.task_id,
    agent_id: existing?.agent_id || "",
    kind: existing?.kind || "transfer",
    status: "running",
    path: existing?.path || null,
    message: payload.bytes_total
      ? `${Math.round((payload.bytes_done / payload.bytes_total) * 100)}% transferred`
      : `${payload.bytes_done} transferred`,
    updated_at: payload.updated_at,
    bytesDone: payload.bytes_done,
    bytesTotal: payload.bytes_total,
  });
}

function clearTasks(): void {
  state.items.clear();
  state.initialized = false;
}

export function useTasksStore() {
  return {
    state: readonly(state),
    ...toRefs(state),
    sortedTasks: computed(() => Array.from(state.items.values()).sort(compareTasksForDisplay)),
    taskCount: computed(() => state.items.size),
    activeTaskCount: computed(() =>
      Array.from(state.items.values()).filter((task) => {
        const status = String(task.status || "").toLowerCase();
        return status === "running" || status === "accepted";
      }).length,
    ),
    failedTaskCount: computed(
      () => Array.from(state.items.values()).filter((task) => String(task.status) === "failed").length,
    ),
    loadTaskList,
    applyTaskSummary,
    applyTaskStatus,
    applyTaskError,
    applyTransferProgress,
    clearTasks,
  };
}
