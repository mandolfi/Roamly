/** ISO calendar date, YYYY-MM-DD. All date math is done in UTC to avoid DST drift. */
export type ISODate = string;
export type Range = { from: ISODate; to: ISODate };

const DAY = 86_400_000;

export function toDate(d: ISODate): Date {
  return new Date(`${d}T00:00:00Z`);
}

export function fromDate(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function makeDate(year: number, month: number, day: number): ISODate {
  return fromDate(new Date(Date.UTC(year, month - 1, day)));
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromDate(new Date(toDate(d).getTime() + n * DAY));
}

/** Number of days from a to b (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);
}

/** Inclusive length of a range in days. */
export function rangeDays(r: Range): number {
  return diffDays(r.from, r.to) + 1;
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(d: ISODate): number {
  return toDate(d).getUTCDay();
}

export function isWeekend(d: ISODate): boolean {
  const w = weekday(d);
  return w === 0 || w === 6;
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function inRange(d: ISODate, r: Range): boolean {
  return d >= r.from && d <= r.to;
}

export function overlaps(a: Range, b: Range): boolean {
  return a.from <= b.to && b.from <= a.to;
}

export function yearOf(d: ISODate): number {
  return Number(d.slice(0, 4));
}

export function maxDate(a: ISODate, b: ISODate): ISODate {
  return a > b ? a : b;
}

export function minDate(a: ISODate, b: ISODate): ISODate {
  return a < b ? a : b;
}
