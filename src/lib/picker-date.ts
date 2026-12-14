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
