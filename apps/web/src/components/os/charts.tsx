'use client';

import { useId, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@hl/ui';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function SparkBars({
  values,
  labels = DAY_LABELS,
  className,
  showLabels = true,
}: {
  values: number[];
  labels?: string[];
  className?: string;
  showLabels?: boolean;
}) {
  const max = Math.max(...values, 1);
  const [active, setActive] = useState<number | null>(null);

  return (
    <div className={cn('space-y-3', className)}>
      <div className="relative flex h-28 items-end gap-2 rounded-2xl bg-gradient-to-b from-muted/50 to-transparent px-2 pb-1 pt-4">
        <div className="pointer-events-none absolute inset-x-2 bottom-1 top-4 flex flex-col justify-between">
          {[0, 1, 2].map((line) => (
            <div key={line} className="border-t border-dashed border-border/70" />
          ))}
        </div>
        {values.map((v, i) => {
          const pct = Math.max(8, (v / max) * 100);
          const isActive = active === i;
          return (
            <button
              key={i}
              type="button"
              className="relative z-[1] flex h-full flex-1 flex-col items-center justify-end"
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            >
              {isActive ? (
                <span className="absolute -top-1 rounded-md bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background shadow-sm">
                  {v}
                </span>
              ) : null}
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${pct}%` }}
                transition={{ duration: 0.55, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  'w-full max-w-[28px] rounded-full transition-shadow',
                  isActive
                    ? 'bg-gradient-to-t from-[#1D4ED8] via-[#2563EB] to-[#93C5FD] shadow-[0_8px_20px_rgba(37,99,235,0.35)]'
                    : 'bg-gradient-to-t from-[#2563EB] to-[#93C5FD]/80',
                )}
              />
            </button>
          );
        })}
      </div>
      {showLabels ? (
        <div className="flex gap-2 px-2">
          {values.map((_, i) => (
            <div
              key={`label-${i}`}
              className={cn(
                'flex-1 text-center text-[10px] font-medium',
                active === i ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {labels[i] ?? DAY_LABELS[i] ?? ''}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AreaChart({
  values,
  labels = DAY_LABELS,
  className,
  height = 140,
}: {
  values: number[];
  labels?: string[];
  className?: string;
  height?: number;
}) {
  const gradId = useId();
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = Math.max(max - min, 1);
  const padX = 12;
  const padY = 16;
  const w = 320;
  const h = height;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const points = values.map((v, i) => {
    const x = padX + (values.length <= 1 ? innerW / 2 : (i / (values.length - 1)) * innerW);
    const y = padY + innerH - ((v - min) / range) * innerH;
    return { x, y, v };
  });

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const area = `${line} L ${points[points.length - 1]?.x ?? padX} ${padY + innerH} L ${points[0]?.x ?? padX} ${padY + innerH} Z`;

  return (
    <div className={cn('space-y-2', className)}>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full overflow-visible" role="img">
        {[0.25, 0.5, 0.75].map((t) => (
          <line
            key={t}
            x1={padX}
            x2={w - padX}
            y1={padY + innerH * t}
            y2={padY + innerH * t}
            stroke="hsl(var(--border))"
            strokeDasharray="4 4"
            strokeWidth="1"
          />
        ))}
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <motion.path
          d={area}
          fill={`url(#${gradId})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
        />
        <motion.path
          d={line}
          fill="none"
          stroke="#2563EB"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#fff" stroke="#2563EB" strokeWidth="2" />
            <title>
              {labels[i] ?? `Point ${i + 1}`}: {p.v}
            </title>
          </g>
        ))}
      </svg>
      <div className="flex justify-between px-1">
        {values.map((_, i) => (
          <span key={`al-${i}`} className="text-[10px] font-medium text-muted-foreground">
            {labels[i] ?? ''}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ProgressRing({
  value,
  size = 88,
  stroke = 8,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const gradId = useId();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, value));
  const offset = c - (clamped / 100) * c;

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#60A5FA" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-base font-semibold tracking-tight">{Math.round(clamped)}%</span>
        {label ? <span className="text-[10px] text-muted-foreground">{label}</span> : null}
      </div>
    </div>
  );
}

export type CalendarEvent = {
  id: string;
  title: string;
  date: Date | string;
  meta?: string;
};

type DayCell = {
  key: string;
  date: Date;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  busy: boolean;
};

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function toDate(value: Date | string) {
  return value instanceof Date ? value : new Date(value);
}

/** Monday-first offset: Mon=0 … Sun=6 */
function mondayIndex(date: Date) {
  return (date.getDay() + 6) % 7;
}

function buildMonthGrid(view: Date, selected: Date, eventDays: Set<string>): DayCell[] {
  const year = view.getFullYear();
  const month = view.getMonth();
  const first = new Date(year, month, 1);
  const startOffset = mondayIndex(first);
  const gridStart = new Date(year, month, 1 - startOffset);
  const today = startOfDay(new Date());
  const selectedDay = startOfDay(selected);

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    return {
      key,
      date,
      day: date.getDate(),
      inMonth: date.getMonth() === month,
      isToday: sameDay(date, today),
      isSelected: sameDay(date, selectedDay),
      busy: eventDays.has(key),
    };
  });
}

export function CalendarWidget({
  events = [],
}: {
  days?: Array<{ d: number; busy?: boolean; today?: boolean }>;
  events?: CalendarEvent[];
}) {
  return <MiniCalendar events={events} />;
}

export function MiniCalendar({
  events = [],
  days: _legacyDays,
}: {
  events?: CalendarEvent[];
  /** @deprecated ignored — calendar now builds a real month grid */
  days?: Array<{ d: number; busy?: boolean; today?: boolean }>;
}) {
  const today = startOfDay(new Date());
  const [view, setView] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(today);

  const normalizedEvents = useMemo(
    () =>
      events.map((e) => ({
        ...e,
        date: startOfDay(toDate(e.date)),
      })),
    [events],
  );

  const eventDays = useMemo(() => {
    const set = new Set<string>();
    for (const e of normalizedEvents) {
      set.add(`${e.date.getFullYear()}-${e.date.getMonth()}-${e.date.getDate()}`);
    }
    // Demo busy days in the viewed month when no real events
    if (set.size === 0) {
      for (const d of [2, 5, 9, 12, 16, 20, 23, 28]) {
        const date = new Date(view.getFullYear(), view.getMonth(), d);
        if (date.getMonth() === view.getMonth()) {
          set.add(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`);
        }
      }
    }
    return set;
  }, [normalizedEvents, view]);

  const cells = useMemo(
    () => buildMonthGrid(view, selected, eventDays),
    [view, selected, eventDays],
  );

  const selectedEvents = useMemo(() => {
    const real = normalizedEvents.filter((e) => sameDay(e.date, selected));
    if (real.length) return real;
    const key = `${selected.getFullYear()}-${selected.getMonth()}-${selected.getDate()}`;
    if (!eventDays.has(key)) return [];
    // Lightweight placeholders so the card never feels empty on busy days
    return [
      {
        id: `demo-${key}-1`,
        title: 'Client sync',
        date: selected,
        meta: '10:00 · 30m',
      },
      {
        id: `demo-${key}-2`,
        title: 'Deliverable review',
        date: selected,
        meta: '14:30 · Design',
      },
    ];
  }, [normalizedEvents, selected, eventDays]);

  const monthLabel = view.toLocaleString(undefined, { month: 'long', year: 'numeric' });
  const selectedLabel = selected.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold tracking-tight">{monthLabel}</p>
          <p className="text-[11px] text-muted-foreground">Pick a day to see what’s on</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border/70 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground"
            onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="h-8 rounded-xl border border-border/70 bg-background px-2.5 text-[11px] font-semibold text-foreground transition hover:bg-muted"
            onClick={() => {
              setView(new Date(today.getFullYear(), today.getMonth(), 1));
              setSelected(today);
            }}
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border/70 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground"
            onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-muted/20 p-2.5">
        <div className="mb-1.5 grid grid-cols-7">
          {DAY_LABELS.map((d) => (
            <div
              key={d}
              className="py-1.5 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
            >
              {d.slice(0, 2)}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => (
            <button
              key={cell.key}
              type="button"
              onClick={() => setSelected(cell.date)}
              className={cn(
                'relative flex aspect-square items-center justify-center rounded-xl text-xs font-medium transition-all',
                !cell.inMonth && 'text-muted-foreground/35',
                cell.inMonth &&
                  !cell.isSelected &&
                  !cell.isToday &&
                  'text-foreground hover:bg-background',
                cell.busy && cell.inMonth && !cell.isSelected && 'bg-primary/10 text-primary',
                cell.isToday && !cell.isSelected && 'ring-1 ring-primary/40',
                cell.isSelected &&
                  'bg-primary text-primary-foreground shadow-[0_8px_18px_rgba(37,99,235,0.28)]',
              )}
            >
              {cell.day}
              {cell.busy && !cell.isSelected ? (
                <span
                  className={cn(
                    'absolute bottom-1 h-1 w-1 rounded-full',
                    cell.inMonth ? 'bg-primary' : 'bg-muted-foreground/40',
                  )}
                />
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-[96px] flex-1 rounded-2xl border border-border/60 bg-background/80 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground">{selectedLabel}</p>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {selectedEvents.length} event{selectedEvents.length === 1 ? '' : 's'}
          </span>
        </div>
        {selectedEvents.length ? (
          <ul className="space-y-2">
            {selectedEvents.slice(0, 3).map((event) => (
              <li
                key={event.id}
                className="flex items-start gap-2.5 rounded-xl border border-border/50 bg-muted/30 px-2.5 py-2"
              >
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">{event.title}</p>
                  {event.meta ? (
                    <p className="truncate text-[11px] text-muted-foreground">{event.meta}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex h-[72px] items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/20 px-3 text-center text-[11px] text-muted-foreground">
            Free day — nothing scheduled
          </div>
        )}
      </div>
    </div>
  );
}
