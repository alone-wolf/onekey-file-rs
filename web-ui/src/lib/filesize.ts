import { type FileSizeUnitSystem, usePreferencesStore } from "@/stores/preferences";

const SIZE_SYSTEMS = {
  decimal: {
    base: 1000,
    units: ["B", "KB", "MB", "GB", "TB", "PB"],
  },
  binary: {
    base: 1024,
    units: ["B", "KiB", "MiB", "GiB", "TiB", "PiB"],
  },
} as const;

export function formatFileSize(
  value: number | null | undefined,
  unitSystem = usePreferencesStore().fileSizeUnitSystem.value as FileSizeUnitSystem,
): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return "—";
  }

  const system = SIZE_SYSTEMS[unitSystem] ?? SIZE_SYSTEMS.decimal;

  if (value < system.base) {
    return `${value} B`;
  }

  let size = value;
  let unitIndex = 0;

  while (size >= system.base && unitIndex < system.units.length - 1) {
    size /= system.base;
    unitIndex += 1;
  }

  const digits = size >= 100 ? 0 : size >= 10 ? 1 : 2;
  return `${size.toFixed(digits)} ${system.units[unitIndex]}`;
}
