export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const moment = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

export const formatDay = (d: Date) => day.format(d);
export const formatMoment = (d: Date) => moment.format(d);

export function startOfDay(d: Date, offsetDays = 0): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offsetDays);
}

/** "5 minutes ago", "yesterday", then the date after a month. Days are days on the calendar, not blocks of 24 hours. */
export function ago(then: Date, now: Date): string {
  const ms = Math.max(0, now.getTime() - then.getTime());
  if (ms < MINUTE) return "just now";
  if (ms < HOUR) return relative.format(-Math.floor(ms / MINUTE), "minute");
  if (ms < DAY) return relative.format(-Math.floor(ms / HOUR), "hour");
  // Rounded, because a day has 23 or 25 hours when the clocks change.
  if (ms < 30 * DAY) return relative.format(-Math.max(1, Math.round((startOfDay(now).getTime() - startOfDay(then).getTime()) / DAY)), "day");
  return formatDay(then);
}
