import type { TaskListResponse, TaskSummary } from "@/types/api";
import { requestJson } from "./http";

export async function listTasks(): Promise<TaskListResponse> {
  return requestJson<TaskListResponse>("/api/tasks");
}

export async function getTask(taskId: string): Promise<TaskSummary> {
  return requestJson<TaskSummary>(`/api/tasks/${taskId}`);
}
