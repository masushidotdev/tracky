const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * The calendar hands back a Date at local midnight. Reading it back through toISOString() shifts it a
 * day east of Greenwich (Rome midnight on the 15th is 23:00Z on the 14th), so the day is built from
 * the local fields instead.
 */
export function pickerDateToIsoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Parse a date string for the calendar picker. Plain `YYYY-MM-DD` strings are built at local
 * midnight instead of going through `new Date(str)` (which parses ISO dates as UTC midnight and
 * shifts them back one day west of Greenwich).
 */
export function parsePickerDate(value: string | undefined): Date | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  const match = ISO_DATE_RE.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return undefined;
    }
    return date;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}
