import { describe, expect, it } from 'vitest';
import { planSample, SAMPLE_LABEL, SAMPLE_TASKS } from './sample';
import { isWorkingDay, workdayOf } from './workdays';

const END = '2026-11-30';

describe('planSample', () => {
  const plan = planSample(END);

  it('dates every task on a working day of the close, WD-2 to WD5', () => {
    for (const t of plan) {
      expect(isWorkingDay(t.dueDate)).toBe(true);
      const wd = workdayOf(t.dueDate, END);
      expect(wd).toBeGreaterThanOrEqual(-2);
      expect(wd).toBeLessThanOrEqual(5);
    }
  });

  it('labels every task as sample data with its entity', () => {
    for (const t of plan) {
      expect(t.labels[0]).toBe(SAMPLE_LABEL);
      expect(t.labels[1]).toMatch(/^entity-(us|uk|de|group)$/);
    }
  });

  it('only depends on tasks due no later than itself, so the links form no cycle', () => {
    const due = new Map(plan.map((t) => [t.ref, t.dueDate]));
    for (const t of plan) for (const b of t.blockedBy) expect((due.get(b) ?? '9999') <= t.dueDate).toBe(true);
  });

  it('names the month being closed', () => {
    expect(plan.find((t) => t.ref === 'payroll')?.summary).toBe('Accrue November payroll');
  });

  it('has unique refs and a chain at least four deep for the critical path', () => {
    expect(new Set(SAMPLE_TASKS.map((t) => t.ref)).size).toBe(SAMPLE_TASKS.length);
    const byRef = new Map(plan.map((t) => [t.ref, t]));
    const depth = (ref: string): number => 1 + Math.max(0, ...(byRef.get(ref)?.blockedBy ?? []).map(depth));
    expect(depth('pack')).toBeGreaterThanOrEqual(4);
  });
});
