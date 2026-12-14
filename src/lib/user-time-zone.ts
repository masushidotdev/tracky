import { DEFAULT_TIME_ZONE, isValidTimeZone } from '../../convex/lib/localDate';

// The user's IANA zone as the browser knows it (decision 0027). The app stores the zone from the
// settings document here once it has loaded; until then, and for visitors who are signed out, the
// browser's own zone is the best answer. Never read the zone of the server rendering the page.
let storedTimeZone: string | undefined;

export function browserTimeZone() {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && isValidTimeZone(zone) ? zone : undefined;
  } catch {
    return undefined;
  }
}

export function setClientTimeZone(timeZone: string | undefined) {
  storedTimeZone = timeZone && isValidTimeZone(timeZone) ? timeZone : undefined;
}

export function getClientTimeZone() {
  return storedTimeZone ?? browserTimeZone() ?? DEFAULT_TIME_ZONE;
}
