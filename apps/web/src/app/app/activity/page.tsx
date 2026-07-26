'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, NativeSelect, cn } from '@hl/ui';
import {
  Handshake,
  ClipboardCheck,
  LifeBuoy,
  ScrollText,
  RefreshCw,
  ArrowUpRight,
  type LucideIcon,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';

type TimelineItem = {
  id: string;
  source: 'crm' | 'approval' | 'ticket' | 'audit';
  type: string;
  title: string;
  body?: string | null;
  href?: string | null;
  occurredAt: string;
  client?: { id: string; name: string } | null;
  actor?: { id: string; firstName: string; lastName: string } | null;
};

type TimelineResponse = {
  total: number;
  bySource: Record<string, number>;
  items: TimelineItem[];
};

type Meta = {
  sources: Array<{ key: string; label: string }>;
  defaultSources?: string[];
};

const SOURCE_META: Record<string, { label: string; icon: LucideIcon; tone: string; chip: string }> =
  {
    crm: {
      label: 'CRM',
      icon: Handshake,
      tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
      chip: 'border-sky-500/30 data-[active=true]:bg-sky-500/15',
    },
    approval: {
      label: 'Approvals',
      icon: ClipboardCheck,
      tone: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
      chip: 'border-violet-500/30 data-[active=true]:bg-violet-500/15',
    },
    ticket: {
      label: 'Help Desk',
      icon: LifeBuoy,
      tone: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
      chip: 'border-amber-500/30 data-[active=true]:bg-amber-500/15',
    },
    audit: {
      label: 'System',
      icon: ScrollText,
      tone: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
      chip: 'border-slate-500/30 data-[active=true]:bg-slate-500/15',
    },
  };

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = startOfDay(new Date());
  const target = startOfDay(d);
  const diff = Math.round((today - target) / (1000 * 60 * 60 * 24));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function actorName(actor?: TimelineItem['actor']) {
  if (!actor) return null;
  return `${actor.firstName} ${actor.lastName}`.trim() || null;
}

function typeLabel(type: string) {
  return type.replaceAll('_', ' ').replaceAll('.', ' · ');
}

export default function ActivityPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canPickClient = useAuthStore((s) => s.can('crm:read'));
  const isClient = useAuthStore((s) => (s.user?.roles ?? []).includes('CLIENT'));
  const [clientId, setClientId] = useState('');
  const [activeSources, setActiveSources] = useState<string[]>(['crm', 'approval', 'ticket']);
  const [includeNoise, setIncludeNoise] = useState(false);

  const meta = useQuery({
    queryKey: ['activity-meta', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Meta>('/activity/meta', { accessToken: accessToken! }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-mini', accessToken],
    enabled: Boolean(accessToken) && canPickClient,
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string }> }>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const availableSources = useMemo(() => {
    const fromMeta = meta.data?.sources ?? [
      { key: 'crm', label: 'CRM' },
      { key: 'approval', label: 'Approvals' },
      { key: 'ticket', label: 'Help Desk' },
    ];
    return fromMeta.filter((s) => s.key !== 'audit' || !isClient);
  }, [meta.data?.sources, isClient]);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (clientId) p.set('clientId', clientId);
    if (activeSources.length) p.set('sources', activeSources.join(','));
    if (includeNoise) p.set('includeNoise', 'true');
    p.set('limit', '60');
    return p.toString();
  }, [clientId, activeSources, includeNoise]);

  const timeline = useQuery({
    queryKey: ['activity-timeline', qs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<TimelineResponse>(`/activity/timeline?${qs}`, { accessToken: accessToken! }),
  });

  const summary = useQuery({
    queryKey: ['activity-summary', clientId, activeSources.join(','), accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => {
      const p = new URLSearchParams();
      if (clientId) p.set('clientId', clientId);
      if (activeSources.length) p.set('sources', activeSources.join(','));
      return apiFetch<{ totalShown: number; last24h: number; bySource: Record<string, number> }>(
        `/activity/summary?${p}`,
        { accessToken: accessToken! },
      );
    },
  });

  const items = timeline.data?.items ?? [];

  const groups = useMemo(() => {
    const map = new Map<string, TimelineItem[]>();
    for (const item of items) {
      const key = dayLabel(item.occurredAt);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return Array.from(map.entries());
  }, [items]);

  function toggleSource(key: string) {
    setActiveSources((prev) => {
      if (prev.includes(key)) {
        const next = prev.filter((s) => s !== key);
        return next.length ? next : prev;
      }
      return [...prev, key];
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Activity"
        description="One timeline for CRM, approvals, help desk, and meaningful system events."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canPickClient ? (
              <NativeSelect value={clientId} onChange={(e) => setClientId(e.target.value)}>
                <option value="">All clients</option>
                {(clients.data?.items ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            ) : null}
            {activeSources.includes('audit') ? (
              <Button
                size="sm"
                variant={includeNoise ? 'default' : 'outline'}
                onClick={() => setIncludeNoise((v) => !v)}
              >
                {includeNoise ? 'Logins shown' : 'Show logins'}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                timeline.refetch();
                summary.refetch();
              }}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        {availableSources.map((s) => {
          const metaS = SOURCE_META[s.key] ?? SOURCE_META.audit!;
          const active = activeSources.includes(s.key);
          const Icon = metaS.icon;
          return (
            <button
              key={s.key}
              type="button"
              data-active={active}
              onClick={() => toggleSource(s.key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                metaS.chip,
                active
                  ? 'text-foreground'
                  : 'border-border/70 bg-background text-muted-foreground hover:bg-muted/60',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {s.label}
              <span className="tabular-nums text-muted-foreground">
                {summary.data?.bySource?.[s.key] ?? timeline.data?.bySource?.[s.key] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Shown" value={String(summary.data?.totalShown ?? items.length)} />
        <StatsCard label="Last 24h" value={String(summary.data?.last24h ?? 0)} delay={0.04} />
        <StatsCard label="CRM" value={String(summary.data?.bySource?.crm ?? 0)} delay={0.08} />
        <StatsCard
          label="Approvals + tickets"
          value={String(
            (summary.data?.bySource?.approval ?? 0) + (summary.data?.bySource?.ticket ?? 0),
          )}
          delay={0.12}
        />
      </div>

      <MetricCard
        title="Timeline"
        action={
          <span className="text-xs text-muted-foreground">
            {items.length} event{items.length === 1 ? '' : 's'}
          </span>
        }
      >
        {!items.length ? (
          <p className="px-2 py-14 text-center text-sm text-muted-foreground">
            No activity for these filters. Try enabling more sources or another client.
          </p>
        ) : (
          <div className="space-y-6">
            {groups.map(([label, groupItems]) => (
              <section key={label}>
                <div className="sticky top-0 z-10 mb-2 flex items-center gap-3 bg-card/95 py-1 backdrop-blur">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {label}
                  </h3>
                  <div className="h-px flex-1 bg-border/70" />
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {groupItems.length}
                  </span>
                </div>

                <ul className="relative space-y-1 pl-2">
                  <span className="absolute bottom-2 left-[1.35rem] top-2 w-px bg-border/80" />
                  {groupItems.map((item) => {
                    const metaS = SOURCE_META[item.source] ?? SOURCE_META.audit!;
                    const Icon = metaS.icon;
                    const actor = actorName(item.actor);
                    const row = (
                      <div className="group relative flex gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-muted/60">
                        <span
                          className={cn(
                            'relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background',
                            metaS.tone,
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {item.title}
                            </p>
                            <Badge variant="outline" className="capitalize">
                              {metaS.label}
                            </Badge>
                            {item.type && item.type !== item.title ? (
                              <Badge variant="secondary" className="max-w-[12rem] truncate">
                                {typeLabel(item.type)}
                              </Badge>
                            ) : null}
                            {item.href ? (
                              <ArrowUpRight className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                            ) : null}
                          </div>
                          {item.body ? (
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                              {item.body}
                            </p>
                          ) : null}
                          <p className="mt-1.5 flex flex-wrap gap-x-2 text-[11px] text-muted-foreground">
                            <span className="font-medium tabular-nums text-foreground/70">
                              {formatTime(item.occurredAt)}
                            </span>
                            {item.client ? <span>{item.client.name}</span> : null}
                            {actor ? <span>{actor}</span> : null}
                          </p>
                        </div>
                      </div>
                    );
                    return (
                      <li key={item.id}>{item.href ? <Link href={item.href}>{row}</Link> : row}</li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </MetricCard>
    </div>
  );
}
