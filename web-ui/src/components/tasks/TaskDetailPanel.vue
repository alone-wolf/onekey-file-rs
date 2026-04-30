<script setup lang="ts">
import {
  formatTaskContent,
  formatTaskKind,
  formatTaskUpdatedAt,
  getTaskAgentLabel,
  summarizeTransferProgress,
} from "@/lib/tasks-panel";
import type { TaskItem } from "@/types/tasks-panel";

defineProps<{
  task: TaskItem;
}>();
</script>

<template>
  <section class="task-detail-card">
    <div class="task-detail-header">
      <strong>{{ formatTaskKind(task.kind) }}</strong>
      <span class="task-status-pill" :class="`status-${task.status}`">
        {{ task.status }}
      </span>
    </div>
    <dl class="task-detail-grid">
      <dt>Agent</dt>
      <dd>{{ getTaskAgentLabel(task) }}</dd>
      <dt v-if="task.source_agent_id">Source Agent</dt>
      <dd v-if="task.source_agent_id">{{ task.source_agent_id }}</dd>
      <dt>Updated</dt>
      <dd>{{ formatTaskUpdatedAt(task.updated_at) }}</dd>
      <dt>Task ID</dt>
      <dd>{{ task.task_id }}</dd>
      <dt>Path</dt>
      <dd>{{ task.target_virtual_path || task.path || "—" }}</dd>
      <dt v-if="task.source_virtual_paths?.length">Source</dt>
      <dd v-if="task.source_virtual_paths?.length">
        {{ task.source_virtual_paths.join(", ") }}
      </dd>
      <dt v-if="summarizeTransferProgress(task)">Transfer</dt>
      <dd v-if="summarizeTransferProgress(task)">{{ summarizeTransferProgress(task) }}</dd>
    </dl>
    <div class="task-detail-section">
      <span class="task-detail-label">Message</span>
      <pre class="task-detail-content">{{ formatTaskContent(task.message) }}</pre>
    </div>
    <div class="task-detail-section">
      <span class="task-detail-label">Result</span>
      <pre class="task-detail-content">{{ formatTaskContent(task.result) }}</pre>
    </div>
  </section>
</template>
