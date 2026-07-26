'use client';

import { cn } from '@hl/ui';
import type { UnifiedCalendarEvent } from './types';
import { formatTime, styleForType } from './calendar-utils';

export function EventChip({
  event,
  dense,
  onClick,
}: {
  event: UnifiedCalendarEvent;
  dense?: boolean;
  onClick?: (event: UnifiedCalendarEvent) => void;
}) {
  const style = styleForType(event.type);
  const hasConflict = (event.conflictIds?.length ?? 0) > 0;

  return (
    <button
      type="button"
      onClick={() => onClick?.(event)}
      className={cn(
        'w-full truncate rounded-md px-1.5 text-left ring-1 transition hover:brightness-95',
        style.bg,
        style.text,
        style.ring,
        dense ? 'py-0.5 text-[10px] leading-tight' : 'py-1 text-xs',
        hasConflict && 'ring-2 ring-rose-500/60',
      )}
      title={event.title}
    >
      {!event.allDay && event.startsAt ? (
        <span className="mr-1 opacity-70">{formatTime(event.startsAt)}</span>
      ) : null}
      {event.title}
    </button>
  );
}

export function EventTypeLegend() {
  const keys = [
    'TASK_DUE',
    'MEETING',
    'DELIVERABLE',
    'DEADLINE',
    'LEAVE',
    'MILESTONE',
    'CONTENT',
    'CUSTOM',
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {keys.map((key) => {
        const s = styleForType(key);
        return (
          <span
            key={key}
            className={cn(
              'rounded-full px-2 py-0.5 text-[11px] font-medium ring-1',
              s.bg,
              s.text,
              s.ring,
            )}
          >
            {s.label}
          </span>
        );
      })}
    </div>
  );
}
