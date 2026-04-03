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
