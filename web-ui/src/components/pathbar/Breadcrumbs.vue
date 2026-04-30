<script setup lang="ts">
defineProps<{
  breadcrumbs: Array<{ label: string; path: string }>;
  currentPath: string;
}>();

const emit = defineEmits<{
  navigate: [path: string];
  edit: [];
}>();

function handleWheel(event: WheelEvent): void {
  const track = event.currentTarget as HTMLDivElement | null;
  if (!track || track.scrollWidth <= track.clientWidth) {
    return;
  }

  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (delta === 0) {
    return;
  }

  event.preventDefault();
  track.scrollLeft += delta;
}
</script>

<template>
  <div class="pathbar-track" @click="emit('edit')" @wheel="handleWheel">
    <div v-for="(crumb, index) in breadcrumbs" :key="crumb.path" class="breadcrumb">
      <span v-if="crumb.path === currentPath" class="breadcrumb-current" aria-current="page">
        {{ crumb.label }}
      </span>
      <button
        v-else
        class="text-button breadcrumb-button"
        type="button"
        @click.stop="emit('navigate', crumb.path)"
      >
        {{ crumb.label }}
      </button>
      <span v-if="index !== breadcrumbs.length - 1" class="crumb-separator">›</span>
    </div>
  </div>
</template>
