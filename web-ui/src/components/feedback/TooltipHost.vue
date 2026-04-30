<script setup lang="ts">
import {
  arrow,
  autoUpdate,
  flip,
  offset,
  shift,
  useFloating,
} from "@floating-ui/vue";
import { computed, nextTick, ref, watch } from "vue";
import { useUiStore } from "@/stores/ui";

const ui = useUiStore();
const reference = ref<HTMLElement | null>(null);
const floating = ref<HTMLElement | null>(null);
const arrowEl = ref<HTMLElement | null>(null);

const { floatingStyles, middlewareData, placement, update } = useFloating(reference, floating, {
  placement: "top",
  strategy: "fixed",
  whileElementsMounted: autoUpdate,
  middleware: [
    offset(10),
    flip({
      padding: 8,
    }),
    shift({
      padding: 8,
    }),
    arrow({
      element: arrowEl,
    }),
  ],
});

const arrowStyle = computed(() => {
  const side = placement.value.split("-")[0];
  const staticSideByPlacement: Record<string, string> = {
    top: "bottom",
    bottom: "top",
    left: "right",
    right: "left",
  };
  const staticSide = staticSideByPlacement[side];
  const arrowData = middlewareData.value.arrow;

  return {
    left: arrowData?.x != null ? `${arrowData.x}px` : "",
    top: arrowData?.y != null ? `${arrowData.y}px` : "",
    right: "",
    bottom: "",
    [staticSide]: "-5px",
  };
});

watch(
  () => ui.tooltip.value.anchorEl,
  async (anchorEl) => {
    reference.value = anchorEl;
    await nextTick();
    void update();
  },
  { immediate: true },
);

watch(
  () => ui.tooltip.value.open,
  async (open) => {
    if (!open) {
      reference.value = null;
      return;
    }

    await nextTick();
    void update();
  },
);
</script>

<template>
  <Teleport to="body">
    <div
      v-if="ui.tooltip.value.open && ui.tooltip.value.label && ui.tooltip.value.anchorEl"
      ref="floating"
      class="floating-tooltip-vue"
      :data-placement="placement"
      :style="floatingStyles"
      role="tooltip"
    >
      {{ ui.tooltip.value.label }}
      <div ref="arrowEl" class="floating-tooltip-arrow" :style="arrowStyle" aria-hidden="true" />
    </div>
  </Teleport>
</template>
