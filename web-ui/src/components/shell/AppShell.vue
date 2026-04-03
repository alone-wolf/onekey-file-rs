<script setup lang="ts">
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import ToastStack from "@/components/feedback/ToastStack.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import TooltipHost from "@/components/feedback/TooltipHost.vue";
import { useAuth } from "@/composables/useAuth";
import { useAgentsStore } from "@/stores/agents";
import { useNavigationStore } from "@/stores/navigation";
import { useUiStore } from "@/stores/ui";

const auth = useAuth();
const agents = useAgentsStore();
const navigation = useNavigationStore();
const ui = useUiStore();

async function handleLogoutClick(): Promise<void> {
  await auth.logout();
}

async function handleAgentChange(event: Event): Promise<void> {
  const select = event.target as HTMLSelectElement;
  const agentId = select.value;
  if (!agentId || agentId === agents.selectedAgentId.value) {
    return;
  }

  await navigation.navigateToAgent(agentId);
}
</script>

<template>
  <div class="app-shell-frame">
    <header class="shell-header">
      <div class="shell-header-leading">
        <strong class="shell-wordmark">Onekey Files</strong>
        <label class="header-agent-select-shell">
          <select
            class="header-agent-select"
            :disabled="agents.loading.value || navigation.navigationPending.value || agents.agents.value.length === 0"
            :value="agents.selectedAgentId.value"
            aria-label="Current Agent"
            @change="handleAgentChange"
          >
            <option v-if="agents.agents.value.length === 0" value="">No agent</option>
            <option v-for="agent in agents.agents.value" :key="agent.agent_id" :value="agent.agent_id">
              {{ agent.display_name }}
            </option>
          </select>
        </label>
      </div>
      <div class="session-chip">
        <div class="session-copy">
          <span class="session-label">{{ auth.authEnabled.value ? "Signed in" : "Open mode" }}</span>
          <strong class="session-value">{{ auth.displayUsername.value }}</strong>
        </div>
        <TooltipAnchor v-if="auth.authEnabled.value" label="Log Out" :disabled="auth.loginPending.value">
          <button
            class="icon-button icon-button--accent"
            type="button"
            aria-label="Log Out"
            :disabled="auth.loginPending.value"
            @click="handleLogoutClick"
          >
            <ActionIcon name="logout" />
          </button>
        </TooltipAnchor>
        <TooltipAnchor label="Settings">
          <button
            class="icon-button"
            type="button"
            aria-label="Settings"
            @click="ui.openSettingsDialog()"
          >
            <ActionIcon name="settings" />
          </button>
        </TooltipAnchor>
      </div>
    </header>

    <section class="shell-content">
      <slot />
    </section>
    <ToastStack />
    <TooltipHost />
  </div>
</template>
