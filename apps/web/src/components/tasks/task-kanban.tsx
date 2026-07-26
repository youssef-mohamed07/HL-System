'use client';

import { Badge } from '@hl/ui';
import { STATUS_LABEL, TASK_STATUSES, type TaskRow } from './task-types';

export function TaskKanban({
  tasks,
  onOpen,
  onStatusChange,
}: {
  tasks: TaskRow[];
  onOpen: (task: TaskRow) => void;
  onStatusChange: (taskId: string, status: string) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-5">
      {TASK_STATUSES.map((status) => {
        const column = tasks.filter((t) => t.status === status);
        return (
          <div
            key={status}
            className="min-h-[320px] rounded-2xl border border-border/70 bg-muted/20 p-3"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const id = e.dataTransfer.getData('text/task-id');
              if (id) onStatusChange(id, status);
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {STATUS_LABEL[status]}
              </p>
              <Badge variant="outline">{column.length}</Badge>
            </div>
            <div className="space-y-2">
              {column.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/task-id', task.id)}
                  onClick={() => onOpen(task)}
                  className="w-full rounded-xl border border-border/60 bg-background p-3 text-left shadow-sm transition hover:border-primary/40"
                >
                  <p className="text-sm font-medium">{task.name}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {task.project?.name ?? '—'}
                    {task.dueDate ? ` · ${new Date(task.dueDate).toLocaleDateString()}` : ''}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Badge variant="outline">{task.priority}</Badge>
                    {task.estimatedHours != null ? (
                      <Badge variant="secondary">{task.estimatedHours}h est</Badge>
                    ) : null}
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
