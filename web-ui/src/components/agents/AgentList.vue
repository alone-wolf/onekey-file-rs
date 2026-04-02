<script setup lang="ts">
import type { AgentNode } from "@/types/api";

defineProps<{
  agents: AgentNode[];
  selectedAgentId: string;
}>();

const emit = defineEmits<{
  select: [agentId: string];
}>();
</script>

<template>
  <ul class="agent-list">
    <li
      v-for="agent in agents"
      :key="agent.agent_id"
    >
      <button
        class="agent-item"
        :class="{
          active: agent.agent_id === selectedAgentId,
          offline: agent.status === 'offline',
        }"
        type="button"
        @click="emit('select', agent.agent_id)"
      >
        <span class="agent-title">{{ agent.display_name }}</span>
        <span class="agent-subtitle">{{ agent.agent_id }} • {{ agent.status }}</span>
      </button>
    </li>

    <li v-if="agents.length === 0" class="empty-note">No agent connected.</li>
  </ul>
</template>
