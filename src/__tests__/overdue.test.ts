import { shouldMarkOverdue } from '../utils/overdue.utils';

describe('shouldMarkOverdue', () => {
  const now = new Date('2026-01-10T12:00:00Z');

  it('returns false if task is already marked overdue', () => {
    const task = { status: 'todo', due_date: new Date('2026-01-10T10:00:00Z'), is_overdue: true };
    expect(shouldMarkOverdue(task, now)).toBe(false);
  });

  it('returns false if task is done', () => {
    const task = { status: 'done', due_date: new Date('2026-01-10T10:00:00Z'), is_overdue: false };
    expect(shouldMarkOverdue(task, now)).toBe(false);
  });

  it('returns false if task has no due date', () => {
    const task = { status: 'todo', due_date: null, is_overdue: false };
    expect(shouldMarkOverdue(task, now)).toBe(false);
  });

  it('returns true if due_date is within 24 hours', () => {
    const task = { status: 'todo', due_date: new Date('2026-01-11T10:00:00Z'), is_overdue: false };
    expect(shouldMarkOverdue(task, now)).toBe(true);
  });

  it('returns false if due_date is beyond 24 hours', () => {
    const task = { status: 'todo', due_date: new Date('2026-01-15T12:00:00Z'), is_overdue: false };
    expect(shouldMarkOverdue(task, now)).toBe(false);
  });
});
