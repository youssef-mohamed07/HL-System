'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button, Skeleton } from '@hl/ui';
import { Users, Video } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';
import { ActivityFeed } from '@/components/os/activity-feed';

interface Dashboard {
  totalClients: number;
  activeClients: number;
  leads: number;
  wonDeals: number;
  lostDeals: number;
  revenueForecast: number;
  recentActivities: Array<{
    id: string;
    type: string;
    title: string;
    occurredAt: string;
    client?: { id: string; name: string };
  }>;
  upcomingMeetings: Array<{
    id: string;
    title: string;
    startsAt: string;
    client?: { id: string; name: string };
  }>;
}

export default function CrmDashboardPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const dash = useQuery({
    queryKey: ['crm-dashboard', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Dashboard>('/crm/dashboard', { accessToken: accessToken! }),
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Clients"
        title="Client pipeline"
        description="Lightweight client health feeding projects, meetings, and deliverables."
        actions={
          <Button asChild>
            <Link href="/app/clients">View clients</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatsCard label="Total clients" value={dash.data?.totalClients ?? '—'} icon={Users} />
        <StatsCard
          label="Active"
          value={dash.data?.activeClients ?? '—'}
          icon={Users}
          delay={0.05}
        />
        <StatsCard label="Leads" value={dash.data?.leads ?? '—'} delay={0.1} />
        <StatsCard label="Won" value={dash.data?.wonDeals ?? '—'} delay={0.15} />
        <StatsCard label="Lost" value={dash.data?.lostDeals ?? '—'} delay={0.2} />
        <StatsCard
          label="Forecast"
          value={
            dash.data
              ? new Intl.NumberFormat(undefined, {
                  style: 'currency',
                  currency: 'USD',
                  maximumFractionDigits: 0,
                }).format(dash.data.revenueForecast)
              : '—'
          }
          delay={0.25}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <MetricCard
          title="Recent activity"
          action={
            <Link href="/app/clients" className="text-xs font-medium text-primary">
              Clients
            </Link>
          }
        >
          {dash.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <ActivityFeed
              items={(dash.data?.recentActivities ?? []).slice(0, 8).map((a) => ({
                id: a.id,
                title: a.title,
                meta: `${a.type}${a.client ? ` · ${a.client.name}` : ''}`,
                href: a.client ? `/app/clients/${a.client.id}` : '/app/clients',
              }))}
            />
          )}
        </MetricCard>

        <MetricCard
          title="Upcoming meetings"
          action={
            <Link href="/app/meetings" className="text-xs font-medium text-primary">
              All
            </Link>
          }
        >
          <div className="space-y-2">
            {(dash.data?.upcomingMeetings ?? []).slice(0, 6).map((m) => (
              <div
                key={m.id}
                className="flex items-start gap-3 rounded-2xl border border-border/60 bg-muted/30 px-3 py-3"
              >
                <span className="rounded-xl bg-primary/10 p-2 text-primary">
                  <Video className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-medium">{m.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(m.startsAt).toLocaleString()}
                    {m.client ? ` · ${m.client.name}` : ''}
                  </p>
                </div>
              </div>
            ))}
            {!dash.isLoading && !(dash.data?.upcomingMeetings.length ?? 0) ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No meetings soon</p>
            ) : null}
          </div>
        </MetricCard>
      </div>
    </div>
  );
}
