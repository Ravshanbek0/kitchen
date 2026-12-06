/** Date/time helpers. Qozon operates in the Asia/Tashkent timezone. */

const TASHKENT = "Asia/Tashkent";

/** `19:45` — used for ETA lines and order timestamps. */
export function formatTime(value: Date | string | number, locale = "uz-UZ"): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TASHKENT,
  }).format(date);
}

/** `6-dekabr, 19:05` style date+time for order history rows. */
export function formatDateTime(value: Date | string | number, locale = "uz-UZ"): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TASHKENT,
  }).format(date);
}
