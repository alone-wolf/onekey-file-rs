<script setup lang="ts">
import { useAgentsStore } from "@/stores/agents";
import { useNavigationStore } from "@/stores/navigation";
import { useUiStore } from "@/stores/ui";
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import AgentList from "./AgentList.vue";

const agents = useAgentsStore();
const navigation = useNavigationStore();
const ui = useUiStore();

async function handleSelect(agentId: string): Promise<void> {
  await navigation.navigateToAgent(agentId);
}

async function handleRefreshClick(): Promise<void> {
  await agents.loadAgents();
}
</script>

<template>
  <section
    class="panel-card sidebar-panel sidebar-section"
    :class="{ 'sidebar-panel--collapsed': ui.agentsPanelCollapsed.value }"
  >
    <div class="section-header sidebar-section-header">
      <div class="section-title-group">
        <button class="panel-toggle section-title-button" type="button" @click="ui.toggleAgentsPanel()">
          <span>Agents</span>
        </button>
        <span class="panel-meta">{{ agents.onlineAgentCount.value }} online</span>
      </div>
      <div class="section-header-actions">
        <TooltipAnchor label="Refresh Agents" :disabled="agents.loading.value">
          <button
            class="icon-button"
            type="button"
            aria-label="Refresh Agents"
            :disabled="agents.loading.value"
            @click="handleRefreshClick"
          >
            <ActionIcon name="refresh" />
          </button>
        </TooltipAnchor>
      </div>
    </div>

    <div v-if="!ui.agentsPanelCollapsed.value" class="sidebar-section-body">
      <AgentList
        :agents="agents.agents.value"
        :selected-agent-id="agents.selectedAgentId.value"
        @select="handleSelect"
      />
    </div>
  </section>
</template>
