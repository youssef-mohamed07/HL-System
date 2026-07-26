import type { CalendarEventType, UnifiedCalendarEvent } from './types';

export const EVENT_TYPE_STYLES: Record<
  string,
  { label: string; bg: string; text: string; ring: string }
> = {
  TASK_DUE: {
    label: 'Task',
    bg: 'bg-sky-500/20',
    text: 'text-sky-900 dark:text-sky-100',
    ring: 'ring-sky-500/40',
  },
  MEETING: {
    label: 'Meeting',
    bg: 'bg-violet-500/20',
    text: 'text-violet-900 dark:text-violet-100',
    ring: 'ring-violet-500/40',
  },
  CONTENT: {
    label: 'Content',
    bg: 'bg-fuchsia-500/20',
    text: 'text-fuchsia-900 dark:text-fuchsia-100',
    ring: 'ring-fuchsia-500/40',
  },
  LEAVE: {
    label: 'Leave',
    bg: 'bg-amber-500/25',
    text: 'text-amber-950 dark:text-amber-100',
    ring: 'ring-amber-500/40',
  },
  MILESTONE: {
    label: 'Milestone',
    bg: 'bg-emerald-500/20',
    text: 'text-emerald-900 dark:text-emerald-100',
    ring: 'ring-emerald-500/40',
  },
  DELIVERABLE: {
    label: 'Deliverable',
    bg: 'bg-teal-500/20',
    text: 'text-teal-900 dark:text-teal-100',
    ring: 'ring-teal-500/40',
  },
  DEADLINE: {
    label: 'Deadline',
    bg: 'bg-rose-500/20',
    text: 'text-rose-900 dark:text-rose-100',
    ring: 'ring-rose-500/40',
  },
  CUSTOM: {
    label: 'Event',
    bg: 'bg-slate-500/20',
    text: 'text-slate-900 dark:text-slate-100',
    ring: 'ring-slate-500/40',
  },
};

export function styleForType(type: string) {
  return EVENT_TYPE_STYLES[type] ?? EVENT_TYPE_STYLES.CUSTOM!;
}

export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function startOfWeek(d: Date) {
  const x = startOfDay(d);
  const day = x.getDay(); // 0 Sun
  x.setDate(x.getDate() - day);
  return x;
}

export function endOfWeek(d: Date) {
  const x = startOfWeek(d);
  x.setDate(x.getDate() + 6);
  return endOfDay(x);
}

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function toDateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function eventsForDay(events: UnifiedCalendarEvent[], day: Date) {
  const key = toDateKey(day);
  return events.filter((ev) => {
    if (!ev.startsAt) return false;
    const start = new Date(ev.startsAt);
    const end = ev.endsAt ? new Date(ev.endsAt) : start;
    const cursor = startOfDay(start);
    const last = startOfDay(end);
    while (cursor <= last) {
      if (toDateKey(cursor) === key) return true;
      cursor.setDate(cursor.getDate() + 1);
    }
    return false;
  });
}

export function monthMatrix(anchor: Date): Date[] {
  const first = startOfMonth(anchor);
  const gridStart = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
}

export function formatMonthLabel(d: Date) {
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function formatDayLabel(d: Date) {
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatTime(d: string | Date | null | undefined) {
  if (!d) return '';
  return new Date(d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export const ALL_EVENT_TYPES: CalendarEventType[] = [
  'TASK_DUE',
  'MEETING',
  'DELIVERABLE',
  'DEADLINE',
  'LEAVE',
  'MILESTONE',
  'CONTENT',
  'CUSTOM',
];
