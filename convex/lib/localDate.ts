// The only place that turns an instant into a user's calendar day or month (decision 0027).
// Everything after that point is plain `YYYY-MM-DD` / `YYYY-MM` string arithmetic through
// Date.UTC, which has no daylight saving and needs no zone. Never build a local-midnight
// instant: format an instant into a local date instead, so skipped and repeated hours cannot
// produce an invalid time.

export const DEFAULT_TIME_ZONE = 'UTC';

const IANA_SHAPE = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/;
const MAX_TIME_ZONE_LENGTH = 64;

const formatters = new Map<string, Intl.DateTimeFormat | null>();

function formatterFor(timeZone: string) {
  let formatter = formatters.get(timeZone);
  if (formatter === undefined) {
    try {
      formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
    } catch {
      formatter = null;
    }
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** True for an IANA zone name this runtime knows ("Europe/Rome", "UTC"). Offsets such as "+01:00" are not zones. */
export function isValidTimeZone(timeZone: string) {
  return (
    typeof timeZone === 'string' &&
    timeZone.length > 0 &&
    timeZone.length <= MAX_TIME_ZONE_LENGTH &&
    IANA_SHAPE.test(timeZone) &&
    formatterFor(timeZone) !== null
  );
}

/** The calendar day (`YYYY-MM-DD`) and month (`YYYY-MM`) an instant falls on in `timeZone`. An unknown zone reads as UTC. */
export function localDateParts(timeZone: string, instantMs: number = Date.now()) {
  const formatter = formatterFor(timeZone) ?? formatterFor(DEFAULT_TIME_ZONE);
  if (!formatter) {
    const date = new Date(instantMs).toISOString().slice(0, 10);
    return { date, period: date.slice(0, 7) };
  }
  const parts = formatter.formatToParts(new Date(instantMs));
  const get = (type: 'year' | 'month' | 'day') => parts.find((part) => part.type === type)?.value ?? '';
  const period = `${get('year')}-${get('month')}`;
  return { date: `${period}-${get('day')}`, period };
}

export function localDate(timeZone: string, instantMs: number = Date.now()) {
  return localDateParts(timeZone, instantMs).date;
}

export function localPeriod(timeZone: string, instantMs: number = Date.now()) {
  return localDateParts(timeZone, instantMs).period;
}

/** The zone stored on `userSettings`, or UTC (today's behaviour) when there is none or it is unusable. */
export function resolveTimeZone(settings: { timeZone?: string } | null | undefined) {
  const stored = settings?.timeZone;
  return stored && isValidTimeZone(stored) ? stored : DEFAULT_TIME_ZONE;
}
