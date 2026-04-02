<script setup lang="ts">
import { computed } from "vue";
import { useUiStore } from "@/stores/ui";

const ui = useUiStore();

const tooltipStyle = computed(() => {
  const left = Math.min(window.innerWidth - 24, Math.max(24, ui.tooltip.value.x));
  const top = Math.max(24, ui.tooltip.value.y);
  return {
    left: `${left}px`,
    top: `${top}px`,
  };
});
</script>

<template>
  <div
    v-if="ui.tooltip.value.open && ui.tooltip.value.label"
    class="floating-tooltip-vue"
    :style="tooltipStyle"
    role="tooltip"
  >
    {{ ui.tooltip.value.label }}
  </div>
</template>
