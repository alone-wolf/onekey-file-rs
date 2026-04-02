export type ApiDateValue = string | number[] | null | undefined;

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
  locale = "en",
  options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  },
): string {
  if (!value) {
    return "—";
  }

  const date = parseApiDateValue(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat(locale, options).format(date);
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
