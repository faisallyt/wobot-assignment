import { computeReportStats } from '../utils/report.utils';

describe('computeReportStats', () => {
  it('returns all zeros for an empty task list', () => {
    const result = computeReportStats([]);
    expect(result.total).toBe(0);
    expect(result.completionRatePercent).toBe(0);
    expect(result.overdueCount).toBe(0);
  });

  it('correctly counts tasks by status', () => {
    const tasks = [
      { status: 'todo' as const, priority: 'low', is_overdue: false },
      { status: 'in_progress' as const, priority: 'medium', is_overdue: false },
      { status: 'done' as const, priority: 'high', is_overdue: false },
    ];
    const result = computeReportStats(tasks);
    expect(result.byStatus.todo).toBe(1);
    expect(result.byStatus.in_progress).toBe(1);
    expect(result.byStatus.done).toBe(1);
  });

  it('calculates completion rate correctly', () => {
    const tasks = [
      { status: 'done' as const, priority: 'low', is_overdue: false },
      { status: 'done' as const, priority: 'low', is_overdue: false },
      { status: 'todo' as const, priority: 'low', is_overdue: false },
      { status: 'todo' as const, priority: 'low', is_overdue: false },
    ];
    const result = computeReportStats(tasks);
    expect(result.completionRatePercent).toBe(50);
  });

  it('counts overdue tasks correctly', () => {
    const tasks = [
      { status: 'todo' as const, priority: 'high', is_overdue: true },
      { status: 'in_progress' as const, priority: 'medium', is_overdue: true },
      { status: 'todo' as const, priority: 'low', is_overdue: false },
    ];
    const result = computeReportStats(tasks);
    expect(result.overdueCount).toBe(2);
  });
});
