<script setup lang="ts">
defineProps<{
  breadcrumbs: Array<{ label: string; path: string }>;
  currentPath: string;
}>();

const emit = defineEmits<{
  navigate: [path: string];
  edit: [];
}>();
</script>

<template>
  <div class="pathbar-track" @click="emit('edit')">
    <button
      v-for="crumb in breadcrumbs"
      :key="crumb.path"
      class="crumb-button"
      :class="{ current: crumb.path === currentPath }"
      type="button"
      @click.stop="emit('navigate', crumb.path)"
    >
      {{ crumb.label }}
    </button>
  </div>
</template>
