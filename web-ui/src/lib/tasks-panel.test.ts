import { describe, expect, it } from "vitest";
import {
  formatTaskContent,
  formatTaskKind,
  getTaskAgentLabel,
  getTaskPrimaryCopy,
  getTaskSecondaryCopy,
  groupTasksForDisplay,
  normalizeTaskStatus,
  summarizeTaskResult,
  summarizeTransferProgress,
} from "./tasks-panel";
import type { TaskItem } from "@/types/tasks-panel";

function createTask(overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    task_id: "task-1",
    agent_id: "agent-a",
    kind: "transfer.copy",
    status: "running",
    path: "/a",
    message: null,
    updated_at: "2026-04-07T10:00:00Z",
    ...overrides,
  };
}

describe("tasks panel helpers", () => {
  it("normalizes task status", () => {
    expect(normalizeTaskStatus(" Running ")).toBe("running");
  });

  it("formats kind and content consistently", () => {
    expect(formatTaskKind("transfer.copy")).toBe("Transfer Copy");
    expect(formatTaskContent({ ok: true })).toContain("\"ok\": true");
    expect(formatTaskContent("")).toBe("—");
  });

  it("builds task copy and labels", () => {
    const task = createTask({
      target_agent_id: "agent-b",
      target_virtual_path: "/dst",
      message: "Copied successfully",
    });

    expect(getTaskAgentLabel(task)).toBe("agent-b");
    expect(getTaskPrimaryCopy(task)).toBe("/dst");
    expect(getTaskSecondaryCopy(task)).toBe("Copied successfully");
  });

  it("summarizes results and transfer progress", () => {
    expect(summarizeTaskResult({ files: 2, bytes: 100 })).toBe("files: 2 • bytes: 100");
    expect(summarizeTransferProgress({ bytesDone: 50, bytesTotal: 100 })).toBe("50% • 50/100");
    expect(summarizeTransferProgress({ bytesDone: 50, bytesTotal: null })).toBe("50 bytes");
  });

  it("groups tasks by normalized status", () => {
    const groups = groupTasksForDisplay([
      createTask({ task_id: "task-active", status: "Running" }),
      createTask({ task_id: "task-failed", status: "FAILED" }),
      createTask({ task_id: "task-completed", status: "completed" }),
      createTask({ task_id: "task-cancelled", status: "cancelled" }),
    ]);

    expect(groups.map((group) => group.key)).toEqual(["active", "failed", "completed", "cancelled"]);
    expect(groups[0]?.items[0]?.task_id).toBe("task-active");
  });
});
