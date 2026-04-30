import type { TaskSummary } from "@/types/api";

export interface TaskItem extends TaskSummary {
  source_agent_id?: string | null;
  target_agent_id?: string | null;
  source_virtual_paths?: string[] | null;
  target_virtual_path?: string | null;
  bytesDone?: number;
  bytesTotal?: number | null;
}
