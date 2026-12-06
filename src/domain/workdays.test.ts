import { describe, expect, it } from 'vitest';
import { dateOfWorkday, isIsoDate, previousMonthEnd, workdayOf } from './workdays';

// November 2026 ends on a Monday.
const END = '2026-11-30';

describe('workdays from the period end', () => {
  it('counts WD1 as the first working day after the period end', () => {
    expect(dateOfWorkday(1, END)).toBe('2026-12-01');
    expect(dateOfWorkday(4, END)).toBe('2026-12-04');
    expect(dateOfWorkday(5, END)).toBe('2026-12-07'); // skips the weekend
  });

  it('counts WD-1 as the last working day of the month and WD-2 the one before', () => {
    expect(dateOfWorkday(-1, END)).toBe('2026-11-30');
    expect(dateOfWorkday(-2, END)).toBe('2026-11-27'); // Friday
  });

  it('handles a period end that falls on a weekend', () => {
    // October 2026 ends on a Saturday: WD-1 is Friday 30th, WD1 is Monday 2 Nov.
    expect(dateOfWorkday(-1, '2026-10-31')).toBe('2026-10-30');
    expect(dateOfWorkday(1, '2026-10-31')).toBe('2026-11-02');
  });

  it('maps dates back to workdays, both sides of the period end', () => {
    expect(workdayOf('2026-12-03', END)).toBe(3);
    expect(workdayOf('2026-12-07', END)).toBe(5);
    expect(workdayOf('2026-11-30', END)).toBe(-1);
    expect(workdayOf('2026-11-27', END)).toBe(-2);
  });

  it('puts weekend dates on the working day the work happens', () => {
    expect(workdayOf('2026-12-05', END)).toBe(5); // Saturday after WD4 -> Monday, WD5
    expect(workdayOf('2026-11-29', END)).toBe(-2); // Sunday before the end -> Friday, WD-2
  });

  it('round-trips every workday', () => {
    for (const n of [-5, -3, -2, -1, 1, 2, 3, 8, 15]) expect(workdayOf(dateOfWorkday(n, END), END)).toBe(n);
  });

  it('refuses workday 0 and malformed dates', () => {
    expect(() => dateOfWorkday(0, END)).toThrow();
    expect(() => workdayOf('2026-13-01', END)).toThrow();
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('2026-02-28')).toBe(true);
  });

  it('finds the previous month end, across a year boundary', () => {
    expect(previousMonthEnd('2026-12-06')).toBe('2026-11-30');
    expect(previousMonthEnd('2027-01-04')).toBe('2026-12-31');
    expect(previousMonthEnd('2028-03-01')).toBe('2028-02-29');
  });
});
