import { type DateTimeFormatPreset, usePreferencesStore } from "@/stores/preferences";

export type ApiDateValue = string | number[] | null | undefined;

const DATE_TIME_FORMAT_PRESETS: DateTimeFormatPreset[] = [
  "slash-datetime",
  "en-short",
  "iso-local",
  "iso-utc",
  "slash-date",
  "time-only",
];

function dateFromOrdinalComponents(
  year: number,
  ordinalDay: number,
  hour: number,
  minute: number,
  second: number,
  nanosecond: number,
  offsetHour: number,
  offsetMinute: number,
  offsetSecond: number,
): Date {
  const utcMidnight = Date.UTC(year, 0, ordinalDay, hour, minute, second, Math.floor(nanosecond / 1_000_000));
  const offsetMs =
    (((offsetHour * 60) + offsetMinute) * 60 + offsetSecond) * 1000;
  return new Date(utcMidnight - offsetMs);
}

export function parseApiDateValue(value: ApiDateValue): Date {
  if (Array.isArray(value)) {
    const [
      year,
      ordinalDay = 1,
      hour = 0,
      minute = 0,
      second = 0,
      nanosecond = 0,
      offsetHour = 0,
      offsetMinute = 0,
      offsetSecond = 0,
    ] = value;
    if (
      [year, ordinalDay, hour, minute, second, nanosecond, offsetHour, offsetMinute, offsetSecond].some(
        (part) => typeof part !== "number",
      )
    ) {
      return new Date(Number.NaN);
    }

    return dateFromOrdinalComponents(
      year,
      ordinalDay,
      hour,
      minute,
      second,
      nanosecond,
      offsetHour,
      offsetMinute,
      offsetSecond,
    );
  }

  const direct = new Date(value ?? Number.NaN);
  if (!Number.isNaN(direct.getTime())) {
    return direct;
  }

  const text = String(value || "").trim();
  const timeRsMatch = text.match(
    /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}(?:\.\d+)?) ([+-]\d{2}:\d{2})(?::\d{2})?$/,
  );
  if (timeRsMatch) {
    const [, datePart, timePart, offsetPart] = timeRsMatch;
    return new Date(`${datePart}T${timePart}${offsetPart}`);
  }

  return new Date(Number.NaN);
}

export function formatApiDateValue(
  value: ApiDateValue,
  formatOrLocale?: DateTimeFormatPreset | string,
  options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  },
): string {
  if (!value) {
    return "—";
  }

  const date = parseApiDateValue(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  if (isDateTimeFormatPreset(formatOrLocale)) {
    return formatDateWithPreset(date, formatOrLocale);
  }

  if (typeof formatOrLocale === "string") {
    return new Intl.DateTimeFormat(formatOrLocale, options).format(date);
  }

  return formatDateWithPreset(date, usePreferencesStore().dateTimeFormat.value);
}

function isDateTimeFormatPreset(value: unknown): value is DateTimeFormatPreset {
  return typeof value === "string" && DATE_TIME_FORMAT_PRESETS.includes(value as DateTimeFormatPreset);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function formatDateParts(date: Date, useUtc = false): {
  year: number;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
} {
  const year = useUtc ? date.getUTCFullYear() : date.getFullYear();
  const month = pad((useUtc ? date.getUTCMonth() : date.getMonth()) + 1);
  const day = pad(useUtc ? date.getUTCDate() : date.getDate());
  const hour = pad(useUtc ? date.getUTCHours() : date.getHours());
  const minute = pad(useUtc ? date.getUTCMinutes() : date.getMinutes());
  const second = pad(useUtc ? date.getUTCSeconds() : date.getSeconds());

  return { year, month, day, hour, minute, second };
}

export function formatDateWithPreset(date: Date, preset: DateTimeFormatPreset): string {
  if (preset === "en-short") {
    return new Intl.DateTimeFormat("en", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  }

  if (preset === "iso-utc") {
    const parts = formatDateParts(date, true);
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`;
  }

  const parts = formatDateParts(date);

  switch (preset) {
    case "iso-local":
      return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
    case "slash-date":
      return `${parts.year}/${parts.month}/${parts.day}`;
    case "time-only":
      return `${parts.hour}:${parts.minute}:${parts.second}`;
    case "slash-datetime":
    default:
      return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
  }
}

export function compareApiDateValues(left: ApiDateValue, right: ApiDateValue): number {
  const leftDate = parseApiDateValue(left);
  const rightDate = parseApiDateValue(right);
  const leftTime = leftDate.getTime();
  const rightTime = rightDate.getTime();

  if (Number.isNaN(leftTime) && Number.isNaN(rightTime)) {
    return String(left || "").localeCompare(String(right || ""));
  }
  if (Number.isNaN(leftTime)) {
    return -1;
  }
  if (Number.isNaN(rightTime)) {
    return 1;
  }

  return leftTime - rightTime;
}
