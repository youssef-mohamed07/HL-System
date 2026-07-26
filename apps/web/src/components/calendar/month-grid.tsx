'use client';

import { cn } from '@hl/ui';
import type { UnifiedCalendarEvent } from './types';
import { eventsForDay, isSameDay, monthMatrix, startOfMonth } from './calendar-utils';
import { EventChip } from './event-chip';

export function MonthGrid({
  anchor,
  events,
  onSelectDay,
  onSelectEvent,
}: {
  anchor: Date;
  events: UnifiedCalendarEvent[];
  onSelectDay?: (day: Date) => void;
  onSelectEvent?: (event: UnifiedCalendarEvent) => void;
}) {
  const days = monthMatrix(anchor);
  const month = startOfMonth(anchor).getMonth();
  const today = new Date();

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-background/60">
      <div className="grid grid-cols-7 border-b border-border/60 bg-muted/40 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="px-2 py-2.5">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const dayEvents = eventsForDay(events, day);
          const inMonth = day.getMonth() === month;
          const isToday = isSameDay(day, today);
          return (
            <div
              key={day.toISOString()}
              className={cn(
                'min-h-[128px] border-b border-r border-border/50 p-2 transition',
                !inMonth && 'bg-muted/20 text-muted-foreground',
                inMonth && 'hover:bg-accent/30',
                dayEvents.length > 0 && inMonth && 'bg-card',
              )}
            >
              <div className="mb-1.5 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => onSelectDay?.(day)}
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold',
                    isToday && 'bg-primary text-primary-foreground',
                  )}
                >
                  {day.getDate()}
                </button>
                {dayEvents.length > 0 ? (
                  <span className="text-[10px] font-medium text-muted-foreground">
                    {dayEvents.length}
                  </span>
                ) : null}
              </div>
              <div className="space-y-1">
                {dayEvents.slice(0, 3).map((ev) => (
                  <EventChip key={ev.id} event={ev} dense onClick={onSelectEvent} />
                ))}
                {dayEvents.length > 3 ? (
                  <p className="px-1 text-[10px] font-medium text-muted-foreground">
                    +{dayEvents.length - 3} more
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
