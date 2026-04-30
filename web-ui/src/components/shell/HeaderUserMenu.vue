<script setup lang="ts">
import {
  autoUpdate,
  flip,
  offset,
  shift,
  useFloating,
} from "@floating-ui/vue";
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import { useAuth } from "@/composables/useAuth";
import { useUiStore } from "@/stores/ui";

const auth = useAuth();
const ui = useUiStore();

const menuOpen = ref(false);
const triggerRef = ref<HTMLElement | null>(null);
const floatingRef = ref<HTMLElement | null>(null);
const menuId = "header-user-menu";
const triggerId = "header-user-menu-trigger";

const { floatingStyles, update } = useFloating(triggerRef, floatingRef, {
  placement: "bottom-end",
  strategy: "fixed",
  whileElementsMounted: autoUpdate,
  middleware: [
    offset(8),
    flip({
      padding: 8,
    }),
    shift({
      padding: 8,
    }),
  ],
});

async function openMenu(): Promise<void> {
  menuOpen.value = true;
  ui.hideTooltip();
  await nextTick();
  void update();
}

function closeMenu(options: { returnFocus?: boolean } = {}): void {
  if (!menuOpen.value) {
    return;
  }

  menuOpen.value = false;
  ui.hideTooltip();

  if (options.returnFocus) {
    void nextTick(() => {
      triggerRef.value?.focus();
    });
  }
}

async function toggleMenu(): Promise<void> {
  if (menuOpen.value) {
    closeMenu();
    return;
  }

  await openMenu();
}

function handleDocumentPointerDown(event: PointerEvent): void {
  if (!menuOpen.value) {
    return;
  }

  const target = event.target;
  if (!(target instanceof Node)) {
    closeMenu();
    return;
  }

  if (triggerRef.value?.contains(target) || floatingRef.value?.contains(target)) {
    return;
  }

  closeMenu();
}

function handleDocumentKeydown(event: KeyboardEvent): void {
  if (!menuOpen.value || event.key !== "Escape") {
    return;
  }

  event.preventDefault();
  closeMenu({ returnFocus: true });
}

function handleSettingsClick(): void {
  closeMenu();
  ui.openSettingsDialog();
}

async function handleLogoutClick(): Promise<void> {
  closeMenu();
  await auth.logout();
}

onMounted(() => {
  document.addEventListener("pointerdown", handleDocumentPointerDown);
  document.addEventListener("keydown", handleDocumentKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", handleDocumentPointerDown);
  document.removeEventListener("keydown", handleDocumentKeydown);
});

watch(
  () => auth.authEnabled.value,
  (enabled) => {
    if (!enabled) {
      closeMenu();
    }
  },
);
</script>

<template>
  <div class="user-menu-shell">
    <TooltipAnchor label="User menu">
      <button
        ref="triggerRef"
        :aria-controls="menuOpen ? menuId : undefined"
        :aria-expanded="menuOpen ? 'true' : 'false'"
        aria-haspopup="menu"
        aria-label="Open user menu"
        :id="triggerId"
        class="icon-button user-menu-trigger"
        :class="{ 'is-open': menuOpen }"
        type="button"
        @click="toggleMenu"
      >
        <ActionIcon name="user" />
      </button>
    </TooltipAnchor>

    <teleport to="body">
      <div
        v-if="menuOpen"
        :id="menuId"
        ref="floatingRef"
        class="user-menu"
        :style="floatingStyles"
        role="menu"
        :aria-labelledby="triggerId"
      >
        <div class="user-menu-summary">
          <span class="user-menu-summary-label">Signed in as</span>
          <strong class="user-menu-summary-value">{{ auth.displayUsername.value }}</strong>
        </div>
        <div class="user-menu-divider" aria-hidden="true" />
        <button class="text-button menu-button user-menu-item" role="menuitem" type="button" @click="handleSettingsClick">
          <ActionIcon name="settings" />
          <span>Settings</span>
        </button>
        <button
          class="text-button menu-button user-menu-item user-menu-item--danger"
          role="menuitem"
          type="button"
          :disabled="auth.loginPending.value"
          @click="handleLogoutClick"
        >
          <ActionIcon name="logout" />
          <span>Log Out</span>
        </button>
      </div>
    </teleport>
  </div>
</template>
