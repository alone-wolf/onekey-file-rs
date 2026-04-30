import { formatApiDateValue } from "@/lib/datetime";
import type { TaskItem } from "@/types/tasks-panel";

export interface TaskGroup {
  key: "active" | "failed" | "completed" | "cancelled" | "other";
  title: string;
  items: TaskItem[];
}

const ACTIVE_TASK_STATUS = new Set(["running", "accepted"]);
const FAILED_TASK_STATUS = new Set(["failed"]);
const COMPLETED_TASK_STATUS = new Set(["completed"]);
const CANCELLED_TASK_STATUS = new Set(["cancelled"]);

export function normalizeTaskStatus(status: string | null | undefined): string {
  return String(status || "").trim().toLowerCase();
}

export function isActiveTaskStatus(status: string | null | undefined): boolean {
  return ACTIVE_TASK_STATUS.has(normalizeTaskStatus(status));
}

export function isFailedTaskStatus(status: string | null | undefined): boolean {
  return FAILED_TASK_STATUS.has(normalizeTaskStatus(status));
}

export function formatTaskKind(value: string): string {
  return value
    .split(".")
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

export function formatTaskUpdatedAt(value: TaskItem["updated_at"]): string {
  return formatApiDateValue(value);
}

export function formatTaskContent(value: unknown): string {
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

export function summarizeTaskResult(result: unknown): string {
  if (!result) {
    return "";
  }

  if (typeof result === "string") {
    return result;
  }

  if (typeof result === "object") {
    const pairs = Object.entries(result as Record<string, unknown>).slice(0, 2);
    return pairs.map(([key, value]) => `${key}: ${String(value)}`).join(" • ");
  }

  return String(result);
}

export function summarizeTransferProgress(task: Pick<TaskItem, "bytesDone" | "bytesTotal">): string {
  if (typeof task.bytesDone !== "number") {
    return "";
  }

  if (typeof task.bytesTotal === "number" && task.bytesTotal > 0) {
    return `${Math.round((task.bytesDone / task.bytesTotal) * 100)}% • ${task.bytesDone}/${task.bytesTotal}`;
  }

  return `${task.bytesDone} bytes`;
}

export function getTaskAgentLabel(task: Pick<TaskItem, "agent_id" | "target_agent_id">): string {
  return task.target_agent_id || task.agent_id || "server";
}

export function getTaskPrimaryCopy(task: Pick<TaskItem, "target_virtual_path" | "path" | "message">): string {
  return task.target_virtual_path || task.path || task.message || "No path";
}

export function getTaskSecondaryCopy(task: Pick<TaskItem, "path" | "message" | "result">): string {
  if (task.message && task.message !== task.path) {
    return task.message;
  }

  return summarizeTaskResult(task.result);
}

export function groupTasksForDisplay(tasks: TaskItem[]): TaskGroup[] {
  const groups: TaskGroup[] = [
    {
      key: "active",
      title: "Active",
      items: tasks.filter((task) => isActiveTaskStatus(task.status)),
    },
    {
      key: "failed",
      title: "Failed",
      items: tasks.filter((task) => isFailedTaskStatus(task.status)),
    },
    {
      key: "completed",
      title: "Recent",
      items: tasks.filter((task) => COMPLETED_TASK_STATUS.has(normalizeTaskStatus(task.status))),
    },
    {
      key: "cancelled",
      title: "Cancelled",
      items: tasks.filter((task) => CANCELLED_TASK_STATUS.has(normalizeTaskStatus(task.status))),
    },
    {
      key: "other",
      title: "Other",
      items: tasks.filter((task) => {
        const status = normalizeTaskStatus(task.status);
        return (
          !ACTIVE_TASK_STATUS.has(status) &&
          !FAILED_TASK_STATUS.has(status) &&
          !COMPLETED_TASK_STATUS.has(status) &&
          !CANCELLED_TASK_STATUS.has(status)
        );
      }),
    },
  ];

  return groups.filter((group) => group.items.length > 0);
}
