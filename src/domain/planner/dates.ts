const DAY_MS = 86_400_000;
const DATE_RE = /^\\d{4}-\\d{2}-\\d{2}$/;

export function parseLocalDate(value: string): Date {
  if (!DATE_RE.test(value)) throw new Error(`Invalid date "${value}"; expected YYYY-MM-DD`);
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(`Invalid calendar date: ${value}`);
  }
  return date;
}
export function formatLocalDate(date: Date): string {
  return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
}
export function addDays(value: string, amount: number): string {
  const date = parseLocalDate(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return formatLocalDate(date);
}
export function differenceInDays(start: string, end: string): number {
  return Math.round((parseLocalDate(end).getTime() - parseLocalDate(start).getTime()) / DAY_MS);
}
export function eachDate(start: string, end: string): string[] {
  const count = differenceInDays(start, end);
  if (count < 0) throw new Error("End date must not be before start date");
  return Array.from({ length: count + 1 }, (_, index) => addDays(start, index));
}
export function weekday(value: string): number {
  return parseLocalDate(value).getUTCDay();
}
export function isWeekend(value: string): boolean {
  const day = weekday(value);
  return day === 0 || day === 6;
}
export function inclusiveDays(start: string, end: string): number {
  return differenceInDays(start, end) + 1;
}
