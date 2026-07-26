'use client';

import { useMemo, useState } from 'react';
import { Button } from '@hl/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TaskRow } from './task-types';

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function startOfWeek(d: Date) {
  const x = new Date(d);
  x.setDate(x.getDate() - x.getDay());
  x.setHours(0, 0, 0, 0);
  return x;
}

export function TaskCalendar({
  tasks,
  onOpen,
}: {
  tasks: TaskRow[];
  onOpen: (task: TaskRow) => void;
}) {
  const [anchor, setAnchor] = useState(() => new Date());
  const month = startOfMonth(anchor);
  const gridStart = startOfWeek(month);
  const days = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => {
        const d = new Date(gridStart);
        d.setDate(gridStart.getDate() + i);
        return d;
      }),
    [gridStart],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, TaskRow[]>();
    for (const t of tasks) {
      if (!t.dueDate) continue;
      const key = new Date(t.dueDate).toISOString().slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(t);
      map.set(key, list);
    }
    return map;
  }, [tasks]);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <p className="text-sm font-semibold">
          {anchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </p>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-2xl border border-border/70">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div
            key={d}
            className="bg-muted/40 px-2 py-2 text-center text-[11px] font-semibold uppercase text-muted-foreground"
          >
            {d}
          </div>
        ))}
        {days.map((day) => {
          const key = day.toISOString().slice(0, 10);
          const items = byDay.get(key) ?? [];
          const inMonth = day.getMonth() === month.getMonth();
          return (
            <div
              key={key}
              className={`min-h-[96px] border-t border-r border-border/50 p-1.5 ${inMonth ? '' : 'bg-muted/20 text-muted-foreground'}`}
            >
              <p className="mb-1 text-xs font-medium">{day.getDate()}</p>
              <div className="space-y-0.5">
                {items.slice(0, 3).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onOpen(t)}
                    className="block w-full truncate rounded-md bg-sky-500/15 px-1 py-0.5 text-left text-[10px] text-sky-800 dark:text-sky-200"
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
