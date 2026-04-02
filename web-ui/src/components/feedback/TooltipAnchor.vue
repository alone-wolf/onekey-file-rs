<script setup lang="ts">
import { ref } from "vue";
import { useUiStore } from "@/stores/ui";

const props = defineProps<{
  label: string;
  disabled?: boolean;
}>();

const ui = useUiStore();
const anchor = ref<HTMLElement | null>(null);

function showTooltip(): void {
  if (props.disabled || !props.label || !anchor.value) {
    return;
  }

  ui.showTooltip(props.label, anchor.value);
}

function hideTooltip(): void {
  ui.hideTooltip();
}
</script>

<template>
  <span
    ref="anchor"
    class="tooltip-anchor"
    @mouseenter="showTooltip"
    @mouseleave="hideTooltip"
    @focusin="showTooltip"
    @focusout="hideTooltip"
  >
    <slot />
  </span>
</template>
