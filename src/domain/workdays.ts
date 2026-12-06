/**
 * The close calendar counts workdays from the period end, the way close teams
 * talk about it: WD-2 and WD-1 are the last two working days of the month being
 * closed, WD1 is the first working day after it. Working days are Monday to
 * Friday; public holidays are not modelled (a stated limit).
 *
 * Dates are calendar days as 'YYYY-MM-DD' strings, handled in UTC so a date
 * never shifts with the server's timezone.
 */

export type IsoDate = string;

const DAY_MS = 86_400_000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function toMs(d: IsoDate): number {
  if (!ISO.test(d)) throw new Error(`Not a calendar date: ${d}`);
  const ms = Date.parse(`${d}T00:00:00Z`);
  if (Number.isNaN(ms)) throw new Error(`Not a calendar date: ${d}`);
  return ms;
}
const fromMs = (ms: number): IsoDate => new Date(ms).toISOString().slice(0, 10);
const addDays = (d: IsoDate, n: number): IsoDate => fromMs(toMs(d) + n * DAY_MS);
const weekday = (d: IsoDate): number => new Date(toMs(d)).getUTCDay(); // 0 Sun … 6 Sat

export const isWorkingDay = (d: IsoDate): boolean => {
  const w = weekday(d);
  return w !== 0 && w !== 6;
};

export function isIsoDate(d: unknown): d is IsoDate {
  if (typeof d !== 'string' || !ISO.test(d)) return false;
  return fromMs(Date.parse(`${d}T00:00:00Z`)) === d;
}

/** Last calendar day of the month before the month `today` falls in. */
export function previousMonthEnd(today: IsoDate): IsoDate {
  const t = new Date(toMs(today));
  return fromMs(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) - DAY_MS);
}

/** The calendar date of a workday number (never 0). */
export function dateOfWorkday(n: number, periodEnd: IsoDate): IsoDate {
  if (!Number.isInteger(n) || n === 0) throw new Error(`Workday must be a non-zero integer, got ${n}`);
  if (n > 0) {
    let d = periodEnd;
    for (let left = n; left > 0; ) {
      d = addDays(d, 1);
      if (isWorkingDay(d)) left--;
    }
    return d;
  }
  let d = periodEnd;
  while (!isWorkingDay(d)) d = addDays(d, -1);
  for (let left = -n - 1; left > 0; ) {
    d = addDays(d, -1);
    if (isWorkingDay(d)) left--;
  }
  return d;
}

/**
 * The workday a date falls on. A weekend date counts as the working day the
 * work would actually happen: the next Monday after the period end, the Friday
 * before it inside the month.
 */
export function workdayOf(date: IsoDate, periodEnd: IsoDate): number {
  const end = toMs(periodEnd);
  let d = date;
  if (toMs(d) > end) {
    while (!isWorkingDay(d)) d = addDays(d, 1);
    let n = 0;
    for (let c = addDays(periodEnd, 1); toMs(c) <= toMs(d); c = addDays(c, 1)) if (isWorkingDay(c)) n++;
    return n;
  }
  while (!isWorkingDay(d)) d = addDays(d, -1);
  let n = 0;
  for (let c = d; toMs(c) <= end; c = addDays(c, 1)) if (isWorkingDay(c)) n++;
  return -n;
}

export const workdayLabel = (n: number): string => `WD${n}`;
