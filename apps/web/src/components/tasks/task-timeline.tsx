'use client';

import { Badge } from '@hl/ui';
import type { TaskRow } from './task-types';

export function TaskTimeline({
  tasks,
  onOpen,
}: {
  tasks: TaskRow[];
  onOpen: (task: TaskRow) => void;
}) {
  const dated = [...tasks]
    .filter((t) => t.dueDate)
    .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime());

  if (!dated.length) {
    return <p className="text-sm text-muted-foreground">No dated tasks for the timeline.</p>;
  }

  const min = new Date(dated[0]!.dueDate!).getTime();
  const max = new Date(dated[dated.length - 1]!.dueDate!).getTime();
  const span = Math.max(max - min, 1);

  return (
    <div className="space-y-3 rounded-2xl border border-border/70 p-4">
      {dated.map((task) => {
        const start = new Date(task.dueDate!).getTime();
        const left = ((start - min) / span) * 100;
        return (
          <button
            key={task.id}
            type="button"
            onClick={() => onOpen(task)}
            className="grid w-full grid-cols-[180px_1fr] items-center gap-3 text-left"
          >
            <div>
              <p className="truncate text-sm font-medium">{task.name}</p>
              <p className="text-[11px] text-muted-foreground">{task.project?.name}</p>
            </div>
            <div className="relative h-8 rounded-full bg-muted/50">
              <div
                className="absolute top-1/2 h-5 -translate-y-1/2 rounded-full bg-primary/80 px-2 text-[10px] font-medium leading-5 text-primary-foreground"
                style={{ left: `calc(${Math.min(left, 92)}% - 8px)`, minWidth: 72 }}
              >
                {new Date(task.dueDate!).toLocaleDateString()}
              </div>
            </div>
          </button>
        );
      })}
      <div className="flex flex-wrap gap-2 pt-2">
        {dated.slice(0, 6).map((t) => (
          <Badge key={t.id} variant="outline">
            {t.name.slice(0, 18)}
            {t.dependenciesTo?.length ? ` · ${t.dependenciesTo.length} deps` : ''}
          </Badge>
        ))}
      </div>
    </div>
  );
}
