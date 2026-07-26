'use client';

import { cn } from '@hl/ui';
import type { UnifiedCalendarEvent } from './types';
import { addDays, eventsForDay, formatDayLabel, isSameDay, startOfWeek } from './calendar-utils';
import { EventChip } from './event-chip';

export function WeekGrid({
  anchor,
  events,
  onSelectEvent,
}: {
  anchor: Date;
  events: UnifiedCalendarEvent[];
  onSelectEvent?: (event: UnifiedCalendarEvent) => void;
}) {
  const weekStart = startOfWeek(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = new Date();

  return (
    <div className="grid gap-3 md:grid-cols-7">
      {days.map((day) => {
        const dayEvents = eventsForDay(events, day);
        const isToday = isSameDay(day, today);
        return (
          <div
            key={day.toISOString()}
            className={cn(
              'min-h-[220px] rounded-2xl border border-border/70 p-3',
              isToday && 'border-primary/40 bg-primary/5',
            )}
          >
            <p
              className={cn(
                'mb-3 text-xs font-semibold',
                isToday ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              {formatDayLabel(day)}
            </p>
            <div className="space-y-1.5">
              {dayEvents.map((ev) => (
                <EventChip key={ev.id} event={ev} onClick={onSelectEvent} />
              ))}
              {dayEvents.length === 0 ? (
                <p className="text-xs text-muted-foreground">No events</p>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
