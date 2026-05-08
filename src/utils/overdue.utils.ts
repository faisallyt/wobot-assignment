interface TaskDue {
  status: string;
  due_date: Date | null;
  is_overdue: boolean;
}

// Determines if a task should be flagged overdue based on business rules
export function shouldMarkOverdue(task: TaskDue, now: Date = new Date()): boolean {
  if (task.is_overdue) return false;
  if (task.status === 'done') return false;
  if (!task.due_date) return false;

  const threshold = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  return task.due_date <= threshold;
}
