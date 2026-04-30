<script setup lang="ts">
import { computed } from "vue";
import onekeyFilesLogoUrl from "@/assets/onekey-files-logo.svg";
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import ToastStack from "@/components/feedback/ToastStack.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import TooltipHost from "@/components/feedback/TooltipHost.vue";
import HeaderUserMenu from "@/components/shell/HeaderUserMenu.vue";
import PathBarBody from "@/components/pathbar/PathBarBody.vue";
import { useAuth } from "@/composables/useAuth";
import { useTasksStore } from "@/stores/tasks";
import { useUiStore } from "@/stores/ui";

const auth = useAuth();
const tasks = useTasksStore();
const ui = useUiStore();

const tasksButtonLabel = computed(() => {
  if (tasks.failedTaskCount.value > 0) {
    return `Tasks · ${tasks.failedTaskCount.value} failed`;
  }
  if (tasks.activeTaskCount.value > 0) {
    return `Tasks · ${tasks.activeTaskCount.value} active`;
  }
  return `Tasks · ${tasks.taskCount.value} total`;
});

const tasksButtonClass = computed(() => {
  if (tasks.failedTaskCount.value > 0) {
    return "icon-button icon-button--danger";
  }
  if (tasks.activeTaskCount.value > 0) {
    return "icon-button icon-button--accent";
  }
  return "icon-button";
});
</script>

<template>
  <div class="app-shell-frame">
    <header class="shell-header">
      <div class="shell-topbar-main">
        <div class="shell-header-leading">
          <img alt="" aria-hidden="true" class="shell-logo" :src="onekeyFilesLogoUrl" />
          <strong class="shell-wordmark">OneKey Files</strong>
        </div>
        <div class="session-chip">
          <div v-if="!auth.authEnabled.value" class="session-copy">
            <span class="session-label">Open mode</span>
            <strong class="session-value">{{ auth.displayUsername.value }}</strong>
          </div>
          <div class="session-actions">
            <TooltipAnchor :label="tasksButtonLabel">
              <button
                :class="tasksButtonClass"
                type="button"
                aria-label="Tasks"
                @click="ui.toggleTasksPanel()"
              >
                <ActionIcon name="tasks" />
                <span v-if="tasks.taskCount.value > 0" class="icon-button-badge">
                  {{ tasks.activeTaskCount.value || tasks.failedTaskCount.value || tasks.taskCount.value }}
                </span>
              </button>
            </TooltipAnchor>
            <HeaderUserMenu v-if="auth.authEnabled.value" />
            <TooltipAnchor v-else label="Settings">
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
        </div>
      </div>
      <div class="shell-topbar-nav">
        <PathBarBody />
      </div>
    </header>

    <section class="shell-content">
      <slot />
    </section>
    <ToastStack />
    <TooltipHost />
  </div>
</template>
