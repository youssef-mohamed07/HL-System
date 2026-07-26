'use client';

import { useQuery } from '@tanstack/react-query';
import { Badge, Button } from '@hl/ui';
import { Activity, Database, RefreshCw, Server } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import type { HealthStatus } from '@/lib/platform-types';
import { Panel, StatCard } from '@/components/stat-card';

const ICONS: Record<string, typeof Server> = {
  api: Server,
  database: Database,
  redis: Activity,
};

export default function HealthPage() {
  const health = useQuery({
    queryKey: ['platform-health'],
    queryFn: () => apiFetch<HealthStatus>('/health'),
    refetchInterval: 15_000,
  });

  const checks = Object.entries(health.data?.checks ?? {});

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Platform
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Health</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Live status for API, database, and Redis. Refreshes automatically.
          </p>
        </div>
        <Button variant="outline" onClick={() => health.refetch()} disabled={health.isFetching}>
          <RefreshCw className={`h-4 w-4 ${health.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Overall"
          value={health.data?.status?.toUpperCase() ?? '…'}
          delta={
            health.dataUpdatedAt
              ? `Updated ${new Date(health.dataUpdatedAt).toLocaleTimeString()}`
              : undefined
          }
          icon={Activity}
        />
        {checks.map(([key, value]) => {
          const Icon = ICONS[key] ?? Server;
          return (
            <StatCard
              key={key}
              label={key}
              value={value.toUpperCase()}
              delta={value === 'up' ? 'Healthy' : 'Needs attention'}
              icon={Icon}
            />
          );
        })}
      </div>

      <Panel title="Service checks">
        <div className="grid gap-3 md:grid-cols-3">
          {checks.map(([key, value]) => {
            const Icon = ICONS[key] ?? Server;
            return (
              <div
                key={key}
                className="rounded-2xl border border-border/60 bg-slate-50/80 px-4 py-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-slate-600" />
                    <p className="text-sm font-semibold capitalize">{key}</p>
                  </div>
                  <Badge variant={value === 'up' ? 'success' : 'destructive'}>{value}</Badge>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {value === 'up'
                    ? 'Responding normally.'
                    : 'Check containers, connection strings, and recent deploys.'}
                </p>
              </div>
            );
          })}
          {!checks.length && health.isLoading ? (
            <p className="text-sm text-muted-foreground">Checking services…</p>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}
