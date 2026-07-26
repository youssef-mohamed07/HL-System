'use client';

import Link from 'next/link';
import { cn } from '@hl/ui';

export function ActivityFeed({
  items,
}: {
  items: Array<{
    id: string;
    title: string;
    meta?: string;
    href?: string;
  }>;
}) {
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No recent activity</p>;
  }

  return (
    <ul className="space-y-1">
      {items.map((item, i) => {
        const row = (
          <div
            className={cn(
              'group flex gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-muted/70',
            )}
          >
            <div className="relative mt-1.5">
              <span className="block h-2 w-2 rounded-full bg-primary shadow-[0_0_0_3px_hsl(var(--primary)/0.15)]" />
              {i < items.length - 1 ? (
                <span className="absolute left-1/2 top-3 h-8 w-px -translate-x-1/2 bg-border" />
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                {item.title}
              </p>
              {item.meta ? (
                <p className="truncate text-xs text-muted-foreground">{item.meta}</p>
              ) : null}
            </div>
          </div>
        );
        return <li key={item.id}>{item.href ? <Link href={item.href}>{row}</Link> : row}</li>;
      })}
    </ul>
  );
}

export function Timeline({
  items,
}: {
  items: Array<{ title: string; meta?: string; status?: string }>;
}) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li
          key={item.title}
          className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/30 px-3 py-2.5"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{item.title}</p>
            {item.meta ? (
              <p className="truncate text-xs text-muted-foreground">{item.meta}</p>
            ) : null}
          </div>
          {item.status ? (
            <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              {item.status}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
