<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  DATE_TIME_FORMAT_PRESETS,
  FILE_SIZE_UNIT_OPTIONS,
  type DateTimeFormatPreset,
  type FileSizeUnitSystem,
  usePreferencesStore,
} from "@/stores/preferences";
import { formatDateWithPreset } from "@/lib/datetime";
import { useUiStore } from "@/stores/ui";

const ui = useUiStore();
const preferences = usePreferencesStore();

const draftFileSizeUnitSystem = ref<FileSizeUnitSystem>(preferences.fileSizeUnitSystem.value);
const draftDateTimeFormat = ref<DateTimeFormatPreset>(preferences.dateTimeFormat.value);
const dateTimeFormatOptions = computed(() => {
  const sampleDate = new Date();
  return DATE_TIME_FORMAT_PRESETS.map((preset) => ({
    value: preset,
    label: formatDateWithPreset(sampleDate, preset),
  }));
});

watch(
  () => ui.settingsDialogOpen.value,
  (open) => {
    if (!open) {
      return;
    }

    draftFileSizeUnitSystem.value = preferences.fileSizeUnitSystem.value;
    draftDateTimeFormat.value = preferences.dateTimeFormat.value;
  },
  { immediate: true },
);

function handleCancel(): void {
  ui.closeSettingsDialog();
}

function handleSave(): void {
  preferences.setFileSizeUnitSystem(draftFileSizeUnitSystem.value);
  preferences.setDateTimeFormat(draftDateTimeFormat.value);
  ui.closeSettingsDialog();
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
      v-if="ui.settingsDialogOpen.value"
      class="dialog-backdrop"
      role="presentation"
      @click.self="handleCancel"
    >
      <section class="dialog-card settings-dialog-card" role="dialog" aria-modal="true" @keydown="handleKeydown">
        <header class="dialog-header">
          <h2 class="panel-heading">Settings</h2>
          <p class="panel-copy">Choose how file sizes and timestamps are displayed.</p>
        </header>

        <div class="dialog-body settings-dialog-body">
          <label class="settings-field">
            <span class="settings-label">File Size Units</span>
            <select
              :value="draftFileSizeUnitSystem"
              class="dialog-input"
              @change="draftFileSizeUnitSystem = ($event.target as HTMLSelectElement).value as FileSizeUnitSystem"
            >
              <option v-for="option in FILE_SIZE_UNIT_OPTIONS" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </label>

          <label class="settings-field">
            <span class="settings-label">Date Time Format</span>
            <select
              :value="draftDateTimeFormat"
              class="dialog-input"
              @change="draftDateTimeFormat = ($event.target as HTMLSelectElement).value as DateTimeFormatPreset"
            >
              <option v-for="option in dateTimeFormatOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </label>
        </div>

        <footer class="dialog-footer">
          <button class="button button--secondary" type="button" @click="handleCancel">
            Cancel
          </button>
          <button class="button button--primary" type="button" @click="handleSave">
            Save
          </button>
        </footer>
      </section>
    </div>
  </teleport>
</template>
