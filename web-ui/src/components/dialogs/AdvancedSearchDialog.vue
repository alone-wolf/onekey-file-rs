<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import { parseApiDateValue } from "@/lib/datetime";
import { useFilesStore } from "@/stores/files";
import { useUiStore } from "@/stores/ui";
import type { FileEntryType, FileNameMatchMode, IsoDateTime } from "@/types/api";

const files = useFilesStore();
const ui = useUiStore();

const draft = reactive({
  name: "",
  nameMatchMode: "contains" as FileNameMatchMode,
  recursive: true,
  fileType: "all" as "all" | FileEntryType,
  extensions: "",
  sizeMin: "",
  sizeMax: "",
  modifiedAfter: "",
  modifiedBefore: "",
  includeHidden: false,
  caseSensitive: false,
  limit: "500",
});

const canSearch = computed(() => Boolean(files.currentPath.value) && !files.searchLoading.value);

function toDateTimeLocalInput(value: IsoDateTime | null | undefined): string {
  if (!value) {
    return "";
  }

  const date = parseApiDateValue(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

function parseOptionalNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function parseExtensions(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => item.replace(/^\./, ""));
}

function parseOptionalDateTime(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

watch(
  () => ui.advancedSearchDialogOpen.value,
  (open) => {
    if (!open) {
      return;
    }

    draft.name = files.searchRequest.value.name || "";
    draft.nameMatchMode = files.searchRequest.value.name_match_mode;
    draft.recursive = files.searchRequest.value.recursive;
    draft.fileType = files.searchRequest.value.file_types[0] ?? "all";
    draft.extensions = files.searchRequest.value.extensions.join(", ");
    draft.sizeMin = files.searchRequest.value.size_min == null ? "" : String(files.searchRequest.value.size_min);
    draft.sizeMax = files.searchRequest.value.size_max == null ? "" : String(files.searchRequest.value.size_max);
    draft.modifiedAfter = toDateTimeLocalInput(files.searchRequest.value.modified_after);
    draft.modifiedBefore = toDateTimeLocalInput(files.searchRequest.value.modified_before);
    draft.includeHidden = files.searchRequest.value.include_hidden;
    draft.caseSensitive = files.searchRequest.value.case_sensitive;
    draft.limit = String(files.searchRequest.value.limit || 500);
  },
  { immediate: true },
);

function handleCancel(): void {
  ui.closeAdvancedSearchDialog();
}

async function handleSubmit(): Promise<void> {
  if (!canSearch.value) {
    return;
  }

  const sizeMin = parseOptionalNumber(draft.sizeMin);
  const sizeMax = parseOptionalNumber(draft.sizeMax);
  const modifiedAfter = parseOptionalDateTime(draft.modifiedAfter);
  const modifiedBefore = parseOptionalDateTime(draft.modifiedBefore);
  const limit = parseOptionalNumber(draft.limit) ?? 500;

  if (sizeMin != null && sizeMax != null && sizeMin > sizeMax) {
    ui.pushToast("Min Size cannot be larger than Max Size", "error", 3200);
    return;
  }

  if (modifiedAfter && modifiedBefore && new Date(modifiedAfter) > new Date(modifiedBefore)) {
    ui.pushToast("Modified After must be earlier than Modified Before", "error", 3200);
    return;
  }

  ui.closeAdvancedSearchDialog();

  try {
    await files.runSearch({
      name: draft.name,
      name_match_mode: draft.nameMatchMode,
      recursive: draft.recursive,
      file_types: draft.fileType === "all" ? [] : [draft.fileType],
      extensions: parseExtensions(draft.extensions),
      size_min: sizeMin,
      size_max: sizeMax,
      modified_after: modifiedAfter,
      modified_before: modifiedBefore,
      include_hidden: draft.includeHidden,
      case_sensitive: draft.caseSensitive,
      limit,
    });
  } catch (error) {
    ui.pushToast(error instanceof Error ? error.message : "Search failed", "error", 3600);
  }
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
      v-if="ui.advancedSearchDialogOpen.value"
      class="dialog-backdrop"
      role="presentation"
      @click.self="handleCancel"
    >
      <section
        class="dialog-card settings-dialog-card advanced-search-dialog-card"
        role="dialog"
        aria-modal="true"
        @keydown="handleKeydown"
      >
        <header class="dialog-header">
          <h2 class="panel-heading">Advanced Search</h2>
          <p class="panel-copy">Search from the current folder without leaving the current path context.</p>
        </header>

        <div class="dialog-body settings-dialog-body">
          <label class="settings-field">
            <span class="settings-label">Base Path</span>
            <input class="dialog-input" :value="files.currentPath.value" readonly type="text" />
          </label>

          <div class="search-dialog-grid">
            <label class="settings-field search-dialog-grid-span-2">
              <span class="settings-label">Name</span>
              <input
                v-model="draft.name"
                class="dialog-input"
                placeholder="File or folder name"
                type="text"
              />
            </label>

            <label class="settings-field">
              <span class="settings-label">Match</span>
              <select v-model="draft.nameMatchMode" class="dialog-input">
                <option value="contains">Contains</option>
                <option value="exact">Exact</option>
                <option value="prefix">Prefix</option>
                <option value="suffix">Suffix</option>
              </select>
            </label>

            <label class="settings-field">
              <span class="settings-label">Scope</span>
              <select v-model="draft.recursive" class="dialog-input">
                <option :value="false">Current folder</option>
                <option :value="true">Current folder and subfolders</option>
              </select>
            </label>

            <label class="settings-field">
              <span class="settings-label">Type</span>
              <select v-model="draft.fileType" class="dialog-input">
                <option value="all">All types</option>
                <option value="file">Files only</option>
                <option value="directory">Directories only</option>
                <option value="symlink">Symlinks only</option>
                <option value="other">Other only</option>
              </select>
            </label>

            <label class="settings-field">
              <span class="settings-label">Limit</span>
              <input v-model="draft.limit" class="dialog-input" min="1" step="1" type="number" />
            </label>

            <label class="settings-field search-dialog-grid-span-2">
              <span class="settings-label">Extensions</span>
              <input
                v-model="draft.extensions"
                class="dialog-input"
                placeholder="log, txt, rs"
                type="text"
              />
            </label>

            <label class="settings-field">
              <span class="settings-label">Min Size (bytes)</span>
              <input v-model="draft.sizeMin" class="dialog-input" min="0" step="1" type="number" />
            </label>

            <label class="settings-field">
              <span class="settings-label">Max Size (bytes)</span>
              <input v-model="draft.sizeMax" class="dialog-input" min="0" step="1" type="number" />
            </label>

            <label class="settings-field">
              <span class="settings-label">Modified After</span>
              <input v-model="draft.modifiedAfter" class="dialog-input" type="datetime-local" />
            </label>

            <label class="settings-field">
              <span class="settings-label">Modified Before</span>
              <input v-model="draft.modifiedBefore" class="dialog-input" type="datetime-local" />
            </label>
          </div>

          <label class="checkbox-field">
            <input v-model="draft.includeHidden" type="checkbox" />
            <span>Include hidden files</span>
          </label>

          <label class="checkbox-field">
            <input v-model="draft.caseSensitive" type="checkbox" />
            <span>Case sensitive</span>
          </label>
        </div>

        <footer class="dialog-footer">
          <button class="button button--secondary" type="button" @click="handleCancel">
            Cancel
          </button>
          <button class="button button--primary" :disabled="!canSearch" type="button" @click="handleSubmit">
            Search
          </button>
        </footer>
      </section>
    </div>
  </teleport>
</template>
