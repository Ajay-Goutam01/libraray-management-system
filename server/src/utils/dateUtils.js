import { env } from '../config/env.js';
export const appTimeZone = env.APP_TIMEZONE;
export function toKolkataDate(value = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: appTimeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(value);
}
