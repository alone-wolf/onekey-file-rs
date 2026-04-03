<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { useUiStore } from "@/stores/ui";

const ui = useUiStore();
const inputRef = ref<HTMLInputElement | null>(null);
const selectRef = ref<HTMLSelectElement | null>(null);

watch(
  () => ui.dialog.value.open,
  async (open) => {
    if (open && ui.dialog.value.kind !== "confirm") {
      await nextTick();
      if (ui.dialog.value.kind === "prompt") {
        inputRef.value?.focus();
        inputRef.value?.select();
        return;
      }

      selectRef.value?.focus();
    }
  },
);

function handleCancel(): void {
  ui.closeDialog(ui.dialog.value.kind === "confirm" ? false : null);
}

function handleSubmit(): void {
  if (ui.dialog.value.kind !== "confirm") {
    ui.closeDialog(ui.dialog.value.value);
    return;
  }

  ui.closeDialog(true);
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape") {
    event.preventDefault();
    handleCancel();
  }
}
</script>

<template>
  <teleport to="body">
    <div
      v-if="ui.dialog.value.open"
      class="dialog-backdrop"
      role="presentation"
      @click.self="handleCancel"
    >
      <section class="dialog-card" role="dialog" aria-modal="true" @keydown="handleKeydown">
        <header class="dialog-header">
          <h2 class="panel-heading">{{ ui.dialog.value.title }}</h2>
          <p class="panel-copy">{{ ui.dialog.value.message }}</p>
        </header>

        <div v-if="ui.dialog.value.kind === 'prompt'" class="dialog-body">
          <input
            ref="inputRef"
            :placeholder="ui.dialog.value.placeholder"
            :value="ui.dialog.value.value"
            class="dialog-input"
            type="text"
            @input="ui.setDialogValue(($event.target as HTMLInputElement).value)"
            @keydown.enter.prevent="handleSubmit"
          />
          <p v-if="ui.dialog.value.error" class="inline-error">{{ ui.dialog.value.error }}</p>
        </div>

        <div v-else-if="ui.dialog.value.kind === 'select'" class="dialog-body">
          <select
            ref="selectRef"
            :value="ui.dialog.value.value"
            class="dialog-input"
            @change="ui.setDialogValue(($event.target as HTMLSelectElement).value)"
            @keydown.enter.prevent="handleSubmit"
          >
            <option
              v-for="option in ui.dialog.value.options"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
          <p v-if="ui.dialog.value.error" class="inline-error">{{ ui.dialog.value.error }}</p>
        </div>

        <footer class="dialog-footer">
          <button class="button button--secondary" type="button" @click="handleCancel">
            {{ ui.dialog.value.cancelLabel }}
          </button>
          <button
            class="button"
            :class="ui.dialog.value.danger ? 'button--danger' : 'button--primary'"
            type="button"
            @click="handleSubmit"
          >
            {{ ui.dialog.value.confirmLabel }}
          </button>
        </footer>
      </section>
    </div>
  </teleport>
</template>
