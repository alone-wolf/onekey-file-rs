import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTasksStore } from "./tasks";

const { listTasks } = vi.hoisted(() => ({
  listTasks: vi.fn(),
}));

vi.mock("@/api/tasks", () => ({
  listTasks,
}));

describe("tasks store", () => {
  beforeEach(() => {
    listTasks.mockReset();
    useTasksStore().clearTasks();
  });

  it("normalizes failed and active counts from mixed status casing", () => {
    const store = useTasksStore();

    store.applyTaskSummary({
      task_id: "task-running",
      agent_id: "agent-a",
      kind: "copy",
      status: "Running",
      path: "/tmp/a",
      message: null,
      updated_at: "2026-04-07T12:00:00Z",
    });
    store.applyTaskSummary({
      task_id: "task-failed",
      agent_id: "agent-a",
      kind: "copy",
      status: "FAILED",
      path: "/tmp/b",
      message: "boom",
      updated_at: "2026-04-07T12:01:00Z",
    });

    expect(store.activeTaskCount.value).toBe(1);
    expect(store.failedTaskCount.value).toBe(1);
  });

  it("replaces stale items when loading the latest task list", async () => {
    const store = useTasksStore();

    store.applyTaskSummary({
      task_id: "stale-task",
      agent_id: "agent-a",
      kind: "copy",
      status: "completed",
      path: "/tmp/old",
      message: null,
      updated_at: "2026-04-07T11:00:00Z",
    });

    listTasks.mockResolvedValue({
      tasks: [
        {
          task_id: "fresh-task",
          agent_id: "agent-a",
          kind: "copy",
          status: "running",
          path: "/tmp/new",
          message: null,
          updated_at: "2026-04-07T12:00:00Z",
        },
      ],
    });

    await store.loadTaskList();

    expect(store.taskCount.value).toBe(1);
    expect(store.sortedTasks.value[0]?.task_id).toBe("fresh-task");
  });

  it("keeps transfer progress fields on running tasks", () => {
    const store = useTasksStore();

    store.applyTransferProgress({
      task_id: "transfer-task",
      transfer_id: "transfer-1",
      bytes_done: 128,
      bytes_total: 256,
      updated_at: "2026-04-07T12:00:00Z",
    });

    expect(store.sortedTasks.value[0]).toMatchObject({
      task_id: "transfer-task",
      status: "running",
      bytesDone: 128,
      bytesTotal: 256,
    });
  });
});
