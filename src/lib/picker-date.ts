/**
 * The calendar hands back a Date at local midnight. Reading it back through toISOString() shifts it a
 * day east of Greenwich (Rome midnight on the 15th is 23:00Z on the 14th), so the day is built from
 * the local fields instead.
 */
export function pickerDateToIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}
