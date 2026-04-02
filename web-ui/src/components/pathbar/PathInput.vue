<script setup lang="ts">
import { nextTick, onMounted, ref } from "vue";

defineProps<{
  modelValue: string;
  error: string;
  submitting: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
  submit: [];
  cancel: [];
  blur: [];
  "composition-start": [];
  "composition-end": [];
}>();

const inputRef = ref<HTMLInputElement | null>(null);

async function focusAndSelect(): Promise<void> {
  await nextTick();
  inputRef.value?.focus();
  inputRef.value?.select();
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.isComposing) {
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();
    emit("submit");
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    emit("cancel");
  }
}

onMounted(() => {
  void focusAndSelect();
});
</script>

<template>
  <div class="pathbar-input-shell">
    <input
      ref="inputRef"
      :aria-invalid="error ? 'true' : 'false'"
      :disabled="submitting"
      :value="modelValue"
      class="pathbar-input"
      type="text"
      @blur="emit('blur')"
      @compositionend="emit('composition-end')"
      @compositionstart="emit('composition-start')"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      @keydown="handleKeydown"
    />
  </div>
</template>
