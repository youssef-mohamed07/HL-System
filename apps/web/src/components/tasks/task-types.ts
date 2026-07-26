export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'BLOCKED' | 'DONE';

export type TaskRow = {
  id: string;
  name: string;
  description?: string | null;
  status: TaskStatus | string;
  priority: string;
  kind?: string;
  dueDate?: string | null;
  estimatedHours?: number | null;
  actualHours?: number | null;
  recurrenceRule?: string | null;
  archivedAt?: string | null;
  projectId?: string;
  assigneeId?: string | null;
  parentTaskId?: string | null;
  project?: { id: string; name: string; client?: { name: string } };
  assignee?: { id?: string; firstName?: string; lastName?: string } | null;
  checklistItems?: Array<{ id: string; title: string; done: boolean }>;
  subtasks?: Array<{ id: string; name: string; status: string }>;
  timeEntries?: Array<{ id: string; minutes: number; note?: string | null }>;
  watchers?: Array<{
    id: string;
    kind: string;
    user: { id: string; firstName: string; lastName: string };
  }>;
  attachments?: Array<{ id: string; fileName: string; fileUrl?: string | null }>;
  dependenciesTo?: Array<{ id: string; fromTask: { id: string; name: string; status: string } }>;
  _count?: { subtasks?: number; checklistItems?: number; timeEntries?: number };
};

export const TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'BLOCKED', 'DONE'];

export const STATUS_LABEL: Record<string, string> = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  IN_REVIEW: 'In review',
  BLOCKED: 'Blocked',
  DONE: 'Done',
};
