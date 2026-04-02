<script setup lang="ts">
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import ToastStack from "@/components/feedback/ToastStack.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import TooltipHost from "@/components/feedback/TooltipHost.vue";
import { useAuth } from "@/composables/useAuth";

const auth = useAuth();

async function handleLogoutClick(): Promise<void> {
  await auth.logout();
}
</script>

<template>
  <div class="app-shell-frame">
    <header class="shell-header">
      <div class="shell-header-copy">
        <p class="eyebrow">Remote File Workbench</p>
        <h1 class="shell-title">onekey files</h1>
        <p class="shell-summary">Agent-aware file manager with live task feedback.</p>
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
      </div>
    </header>

    <section class="shell-content">
      <slot />
    </section>
    <ToastStack />
    <TooltipHost />
  </div>
</template>
