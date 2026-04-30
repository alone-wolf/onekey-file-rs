import { reactive, readonly, toRefs } from "vue";

export type FileSizeUnitSystem = "decimal" | "binary";
export type DateTimeFormatPreset =
  | "slash-datetime"
  | "en-short"
  | "iso-local"
  | "iso-utc"
  | "slash-date"
  | "time-only";

const PREFERENCES_STORAGE_KEY = "onekey-files:web-ui:preferences";

const FILE_SIZE_UNIT_SYSTEMS: FileSizeUnitSystem[] = ["decimal", "binary"];
export const DATE_TIME_FORMAT_PRESETS: DateTimeFormatPreset[] = [
  "slash-datetime",
  "en-short",
  "iso-local",
  "iso-utc",
  "slash-date",
  "time-only",
];

export const FILE_SIZE_UNIT_OPTIONS: Array<{ label: string; value: FileSizeUnitSystem }> = [
  { label: "KB / MB / GB (1000)", value: "decimal" },
  { label: "KiB / MiB / GiB (1024)", value: "binary" },
];

interface PersistedPreferences {
  treeViewPanelVisible?: boolean;
  previewPanelVisible?: boolean;
  fileSizeUnitSystem?: FileSizeUnitSystem;
  dateTimeFormat?: DateTimeFormatPreset;
}

function isFileSizeUnitSystem(value: unknown): value is FileSizeUnitSystem {
  return typeof value === "string" && FILE_SIZE_UNIT_SYSTEMS.includes(value as FileSizeUnitSystem);
}

function isDateTimeFormatPreset(value: unknown): value is DateTimeFormatPreset {
  return typeof value === "string" && DATE_TIME_FORMAT_PRESETS.includes(value as DateTimeFormatPreset);
}

function loadPreferences(): Required<PersistedPreferences> {
  const defaults: Required<PersistedPreferences> = {
    treeViewPanelVisible: true,
    previewPanelVisible: true,
    fileSizeUnitSystem: "decimal",
    dateTimeFormat: "slash-datetime",
  };

  if (typeof window === "undefined") {
    return defaults;
  }

  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return defaults;
    }

    const parsed = JSON.parse(raw) as PersistedPreferences;
    return {
      treeViewPanelVisible:
        typeof parsed.treeViewPanelVisible === "boolean"
          ? parsed.treeViewPanelVisible
          : defaults.treeViewPanelVisible,
      previewPanelVisible:
        typeof parsed.previewPanelVisible === "boolean" ? parsed.previewPanelVisible : defaults.previewPanelVisible,
      fileSizeUnitSystem: isFileSizeUnitSystem(parsed.fileSizeUnitSystem)
        ? parsed.fileSizeUnitSystem
        : defaults.fileSizeUnitSystem,
      dateTimeFormat: isDateTimeFormatPreset(parsed.dateTimeFormat)
        ? parsed.dateTimeFormat
        : defaults.dateTimeFormat,
    };
  } catch {
    return defaults;
  }
}

const state = reactive(loadPreferences());

function persistPreferences(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    PREFERENCES_STORAGE_KEY,
    JSON.stringify({
      treeViewPanelVisible: state.treeViewPanelVisible,
      previewPanelVisible: state.previewPanelVisible,
      fileSizeUnitSystem: state.fileSizeUnitSystem,
      dateTimeFormat: state.dateTimeFormat,
    } satisfies PersistedPreferences),
  );
}

function setTreeViewPanelVisible(visible: boolean): void {
  state.treeViewPanelVisible = visible;
  persistPreferences();
}

function setPreviewPanelVisible(visible: boolean): void {
  state.previewPanelVisible = visible;
  persistPreferences();
}

function setFileSizeUnitSystem(unitSystem: FileSizeUnitSystem): void {
  state.fileSizeUnitSystem = unitSystem;
  persistPreferences();
}

function setDateTimeFormat(format: DateTimeFormatPreset): void {
  state.dateTimeFormat = format;
  persistPreferences();
}

export function usePreferencesStore() {
  return {
    state: readonly(state),
    ...toRefs(state),
    setTreeViewPanelVisible,
    setPreviewPanelVisible,
    setFileSizeUnitSystem,
    setDateTimeFormat,
  };
}
