import { onBeforeUnmount, onMounted } from "vue";
import { useAuth } from "@/composables/useAuth";
import { EventSocketClient } from "@/ws/client";
import { useAgentsStore } from "@/stores/agents";
import { useFilesStore } from "@/stores/files";
import {
  NAVIGATION_HISTORY_SILENT,
  useNavigationStore,
} from "@/stores/navigation";
import { useTasksStore } from "@/stores/tasks";
import { useUiStore } from "@/stores/ui";
import type { KnownServerEvent } from "@/types/domain";

export function useTaskEvents() {
  const auth = useAuth();
  const agents = useAgentsStore();
  const files = useFilesStore();
  const navigation = useNavigationStore();
  const tasks = useTasksStore();
  const ui = useUiStore();

  const client = new EventSocketClient({
    getToken: () => auth.token.value || null,
    onEvent: (event) => {
      void handleServerEvent(event, agents, files, navigation, tasks, ui);
    },
    onUnauthorized: () => {
      auth.handleUnauthorized();
      tasks.clearTasks();
    },
  });

  onMounted(() => {
    void tasks.loadTaskList();
    client.connect();
  });

  onBeforeUnmount(() => {
    client.disconnect();
  });

  return {
    tasks,
  };
}

async function handleServerEvent(
  event: KnownServerEvent,
  agents: ReturnType<typeof useAgentsStore>,
  files: ReturnType<typeof useFilesStore>,
  navigation: ReturnType<typeof useNavigationStore>,
  tasks: ReturnType<typeof useTasksStore>,
  ui: ReturnType<typeof useUiStore>,
): Promise<void> {
  switch (event.kind) {
    case "agent.status.changed":
      agents.applyAgentUpdate(event.payload);
      break;
    case "task.seeded":
      tasks.applyTaskSummary(event.payload);
      break;
    case "task.status":
      tasks.applyTaskStatus(event.payload);
      if (event.payload.status === "completed") {
        ui.pushToast(
          event.payload.message || `${event.payload.kind} completed`,
          "success",
        );
      } else if (event.payload.status === "failed") {
        ui.pushToast(
          event.payload.message || `${event.payload.kind} failed`,
          "error",
          3600,
        );
      }
      if (event.payload.status === "completed" || event.payload.status === "failed") {
        if (files.currentPath.value) {
          await navigation.navigateToPath(files.currentPath.value, {
            history: NAVIGATION_HISTORY_SILENT,
            showError: false,
          });
        }
      }
      break;
    case "task.error":
      tasks.applyTaskError(event.payload);
      ui.pushToast(event.payload.error.message, "error", 3600);
      break;
    case "transfer.progress":
      tasks.applyTransferProgress(event.payload);
      break;
    default:
      break;
  }
}
