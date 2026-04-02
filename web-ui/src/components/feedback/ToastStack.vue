<script setup lang="ts">
import { useUiStore } from "@/stores/ui";

const ui = useUiStore();
</script>

<template>
  <section v-if="ui.toasts.value.length > 0" class="toast-stack" aria-live="polite">
    <article
      v-for="toast in ui.toasts.value"
      :key="toast.id"
      class="toast-card"
      :class="`toast-card--${toast.kind}`"
    >
      <p>{{ toast.message }}</p>
      <button
        class="toast-dismiss"
        type="button"
        aria-label="Dismiss notification"
        @click="ui.dismissToast(toast.id)"
      >
        ×
      </button>
    </article>
  </section>
</template>
