export const calendarZone = "Asia/Karachi";

export function formatDate(value: Date | string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone: calendarZone, ...options }).format(new Date(value));
}

export function shortDate(value: Date | string) {
  return formatDate(value, { month: "short", day: "numeric" });
}

export function clockTime(value: Date | string) {
  return formatDate(value, { hour: "numeric", minute: "2-digit" });
}

export function calendarDay(value: Date | string) {
  return formatDate(value, { year: "numeric", month: "2-digit", day: "2-digit" }).replace(
    /^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$1-$2",
  );
}

export function shiftDay(day: string, offset: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function fromCalendarTime(value: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return;
  const probe = new Date(`${value}Z`);
  if (Number.isNaN(probe.getTime()) || probe.toISOString().slice(0, 16) !== value) return;

  const offset = new Intl.DateTimeFormat("en-US", { timeZone: calendarZone, timeZoneName: "longOffset" })
    .formatToParts(probe).find(({ type }) => type === "timeZoneName")?.value.replace("GMT", "");
  return new Date(`${value}${offset || "Z"}`).toISOString();
}

export function toCalendarInput(value: string) {
  const time = formatDate(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${calendarDay(value)}T${time}`;
}

export function initials(value: string) {
  const words = value.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return (words.length > 1 ? `${words[0][0]}${words[1][0]}` : words[0]?.slice(0, 2) ?? "?").toUpperCase();
}
