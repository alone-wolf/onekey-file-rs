<script setup lang="ts">
defineProps<{
  modelValue: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();
</script>

<template>
  <label class="filter-shell">
    <input
      :value="modelValue"
      aria-label="Quick Filter current folder"
      placeholder="Quick Filter current folder"
      type="text"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
  </label>
</template>
