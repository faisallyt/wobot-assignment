interface TaskRow {
  status: 'todo' | 'in_progress' | 'done';
  priority: string;
  is_overdue: boolean;
}

export interface ReportStats {
  total: number;
  byStatus: { todo: number; in_progress: number; done: number };
  overdueCount: number;
  completionRatePercent: number;
}

export function computeReportStats(tasks: TaskRow[]): ReportStats {
  const total = tasks.length;
  const byStatus = { todo: 0, in_progress: 0, done: 0 };
  let overdueCount = 0;

  for (const task of tasks) {
    byStatus[task.status]++;
    if (task.is_overdue) overdueCount++;
  }

  const completionRatePercent = total > 0
    ? Number(((byStatus.done / total) * 100).toFixed(1))
    : 0;

  return { total, byStatus, overdueCount, completionRatePercent };
}
