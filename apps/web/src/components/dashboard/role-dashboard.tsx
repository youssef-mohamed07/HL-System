'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, CreditCard, Handshake, Plus, Users, Video } from 'lucide-react';
import { Badge, Button, Skeleton } from '@hl/ui';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import {
  EXPERIENCE_LABELS,
  isClientRole,
  isStaffRole,
  type ExperienceRole,
} from '@/lib/agency-experience';
import { formatWhen as formatDate, type PlatformOverview } from '@/lib/platform-types';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';
import { ActivityFeed } from '@/components/os/activity-feed';
import { AreaChart, MiniCalendar, SparkBars } from '@/components/os/charts';
import { DashboardSkeleton } from '@/components/os/loading-skeleton';
import type { Paginated } from '@/lib/types';

interface CrmDash {
  totalClients: number;
  activeClients: number;
  leads: number;
  wonDeals: number;
  lostDeals: number;
  revenueForecast: number;
  upcomingMeetings: Array<{
    id: string;
    title: string;
    startsAt: string;
    client?: { id: string; name: string };
  }>;
  recentActivities: Array<{
    id: string;
    type: string;
    title: string;
    occurredAt: string;
    client?: { id: string; name: string };
  }>;
}

type ClientRow = {
  id: string;
  name: string;
  companyName?: string | null;
  status: string;
  priority: string;
  industry?: string | null;
};

type DealBoardStage = {
  id: string;
  name: string;
  key: string;
  deals: Array<{ id: string; title: string; amount: string | number; client?: { name: string } }>;
};

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function money(value: number) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

const COPY: Record<ExperienceRole, string> = {
  PLATFORM_ADMIN: 'Provision agencies, monitor subscriptions, and keep the platform healthy.',
  TENANT_ADMIN: 'You own the company — people, clients, delivery, and settings.',
  MANAGER: 'Lead the company day to day — clients, pipeline, and delivery.',
  ACCOUNT_MANAGER: 'Your clients and the work moving this week.',
  GRAPHIC_DESIGNER: 'Your assigned projects, tasks, and deliverables.',
  VIDEO_EDITOR: 'Your assigned projects, tasks, and deliverables.',
  MODERATOR: 'Company overview and delivery visibility.',
  PHOTOGRAPHER: 'Your assigned projects, tasks, and deliverables.',
  WEB_DEVELOPER: 'Your assigned projects, tasks, and deliverables.',
  CREATIVE_DIRECTOR: 'Creative delivery quality across projects.',
  CLIENT: 'Track work High Level is delivering for you.',
};

export function RoleDashboard({ role, firstName }: { role: ExperienceRole; firstName?: string }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const platformEnabled = Boolean(accessToken) && role === 'PLATFORM_ADMIN';
  const crmEnabled =
    Boolean(accessToken) && role !== 'PLATFORM_ADMIN' && !isClientRole(role) && !isStaffRole(role);
  const deliveryEnabled = Boolean(accessToken) && (isClientRole(role) || isStaffRole(role));

  const platform = useQuery({
    queryKey: ['platform-overview', accessToken],
    enabled: platformEnabled,
    queryFn: () => apiFetch<PlatformOverview>('/platform/overview', { accessToken: accessToken! }),
  });

  const dash = useQuery({
    queryKey: ['os-dashboard', accessToken],
    enabled: crmEnabled,
    queryFn: () => apiFetch<CrmDash>('/crm/dashboard', { accessToken: accessToken! }),
  });

  const clients = useQuery({
    queryKey: ['os-dashboard-clients', accessToken],
    enabled: crmEnabled,
    queryFn: () =>
      apiFetch<Paginated<ClientRow>>('/crm/clients?page=1&limit=6', {
        accessToken: accessToken!,
      }),
  });

  const deliverables = useQuery({
    queryKey: ['os-dashboard-deliverables', accessToken],
    enabled: deliveryEnabled,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string; status: string; project?: { name: string } }>>(
        '/deliverables?limit=8',
        { accessToken: accessToken! },
      ),
  });

  const tasks = useQuery({
    queryKey: ['os-dashboard-tasks', accessToken, role],
    enabled: deliveryEnabled && isStaffRole(role),
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string; status: string; project?: { name: string } }>>(
        '/tasks/mine?limit=8',
        { accessToken: accessToken! },
      ),
  });

  const board = useQuery({
    queryKey: ['os-dashboard-board', accessToken],
    enabled: crmEnabled,
    queryFn: () => apiFetch<DealBoardStage[]>('/crm/deals/board', { accessToken: accessToken! }),
  });

  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  if (platformEnabled && platform.isLoading) {
    return <DashboardSkeleton />;
  }
  if (crmEnabled && (dash.isLoading || clients.isLoading)) {
    return <DashboardSkeleton />;
  }
  if (deliveryEnabled && deliverables.isLoading) {
    return <DashboardSkeleton />;
  }

  const calendarEvents = (dash.data?.upcomingMeetings ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    date: m.startsAt,
    meta: `${formatWhen(m.startsAt)}${m.client ? ` · ${m.client.name}` : ''}`,
  }));

  const stageBars = (board.data ?? [])
    .filter((s) => s.key !== 'lost')
    .slice(0, 7)
    .map((s) => s.deals.length);

  const openPipelineValue = (board.data ?? [])
    .filter((s) => s.key !== 'won' && s.key !== 'lost')
    .reduce((sum, s) => sum + s.deals.reduce((inner, d) => inner + Number(d.amount || 0), 0), 0);

  const topDeals = (board.data ?? [])
    .flatMap((s) => s.deals.map((d) => ({ ...d, stage: s.name })))
    .sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0))
    .slice(0, 5);

  if (role === 'PLATFORM_ADMIN') {
    const ov = platform.data;
    const tenantBars = ['ACTIVE', 'TRIAL', 'SUSPENDED', 'CANCELLED'].map(
      (key) => ov?.tenants.byStatus[key] ?? 0,
    );
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow={EXPERIENCE_LABELS[role]}
          title={`${part}${firstName ? `, ${firstName}` : ''}`}
          description={COPY[role]}
          actions={
            <>
              <Button asChild variant="outline">
                <Link href="/app/platform/analytics">Analytics</Link>
              </Button>
              <Button asChild>
                <Link href="/app/platform/companies">
                  <Plus className="h-4 w-4" />
                  New company
                </Link>
              </Button>
            </>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatsCard
            label="Companies"
            value={ov?.tenants.total ?? '—'}
            delta={`${ov?.tenants.byStatus.ACTIVE ?? 0} active · ${ov?.tenants.byStatus.TRIAL ?? 0} trial`}
            icon={Building2}
          />
          <StatsCard
            label="Subscriptions"
            value={ov?.subscriptions.total ?? '—'}
            delta={`${ov?.subscriptions.byStatus.ACTIVE ?? 0} active`}
            icon={CreditCard}
            delay={0.04}
          />
          <StatsCard
            label="Tenant users"
            value={ov?.users.tenant ?? '—'}
            delta={`${ov?.users.tenantActive ?? 0} active`}
            icon={Users}
            delay={0.08}
          />
          <StatsCard
            label="Operators"
            value={ov?.users.platform ?? '—'}
            delta={`${ov?.plans.active ?? 0} plans live`}
            icon={Handshake}
            delay={0.12}
          />
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <MetricCard
            title="Company health"
            delay={0.05}
            action={
              <Link href="/app/platform/analytics" className="text-xs font-medium text-primary">
                Analytics
              </Link>
            }
          >
            <SparkBars values={tenantBars} labels={['Act', 'Tri', 'Sus', 'Can']} />
            <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(ov?.tenants.byStatus ?? {}).map(([status, count]) => (
                <Badge key={status} variant="outline">
                  {status}: {count}
                </Badge>
              ))}
              {!Object.keys(ov?.tenants.byStatus ?? {}).length ? (
                <p className="text-sm text-muted-foreground">No company data yet.</p>
              ) : null}
            </div>
          </MetricCard>

          <MetricCard
            title="Recent companies"
            className="xl:col-span-2"
            delay={0.08}
            action={
              <Link
                href="/app/platform/companies"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60">
              {(ov?.recentTenants ?? []).map((tenant) => (
                <Link
                  key={tenant.id}
                  href="/app/platform/companies"
                  className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{tenant.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {tenant.slug}
                      {tenant._count ? ` · ${tenant._count.users} users` : ''}
                      {` · ${formatDate(tenant.createdAt)}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="outline">{tenant.plan?.name ?? 'No plan'}</Badge>
                    <Badge variant="secondary">{tenant.status}</Badge>
                  </div>
                </Link>
              ))}
              {!ov?.recentTenants?.length ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No companies yet — provision the first agency.
                </p>
              ) : null}
            </div>
          </MetricCard>

          <MetricCard title="Quick actions" className="xl:col-span-3" delay={0.11}>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  href: '/app/platform/companies',
                  label: 'Companies',
                  description: 'Provision agencies and manage status.',
                },
                {
                  href: '/app/platform/subscriptions',
                  label: 'Subscriptions',
                  description: 'Plans, billing periods, and renewals.',
                },
                {
                  href: '/app/platform/users',
                  label: 'Users',
                  description: 'Operators and tenant directory.',
                },
                {
                  href: '/app/platform/analytics',
                  label: 'Analytics',
                  description: 'Platform usage and plan adoption.',
                },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-2xl border border-border/60 bg-muted/20 px-4 py-3 transition hover:border-primary/30 hover:bg-muted/40"
                >
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                </Link>
              ))}
            </div>
          </MetricCard>
        </div>
      </div>
    );
  }

  if (isClientRole(role) || isStaffRole(role)) {
    const items = deliverables.data?.items ?? [];
    const taskItems = tasks.data?.items ?? [];
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow={EXPERIENCE_LABELS[role]}
          title={`${part}${firstName ? `, ${firstName}` : ''}`}
          description={COPY[role]}
          actions={
            <Button asChild>
              <Link href={isClientRole(role) ? '/app/portal' : '/app/tasks'}>
                {isClientRole(role) ? 'Open portal' : 'My tasks'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          }
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <StatsCard label="Deliverables" value={items.length} />
          <StatsCard
            label="In review"
            value={items.filter((d) => d.status === 'SUBMITTED' || d.status === 'IN_REVIEW').length}
            delay={0.04}
          />
          <StatsCard
            label="Approved"
            value={items.filter((d) => d.status === 'APPROVED').length}
            delay={0.08}
          />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <MetricCard
            title={isClientRole(role) ? 'Latest work' : 'Recent deliverables'}
            action={
              <Link
                href={isClientRole(role) ? '/app/progress' : '/app/deliverables'}
                className="text-xs font-medium text-primary"
              >
                View all
              </Link>
            }
          >
            <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border">
              {items.slice(0, 6).map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{d.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {d.project?.name ?? '—'}
                    </p>
                  </div>
                  <Badge variant="secondary">{d.status.replaceAll('_', ' ')}</Badge>
                </div>
              ))}
              {!items.length ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No deliverables yet.
                </p>
              ) : null}
            </div>
          </MetricCard>
          {isStaffRole(role) ? (
            <MetricCard
              title="My tasks"
              action={
                <Link href="/app/tasks" className="text-xs font-medium text-primary">
                  Open tasks
                </Link>
              }
            >
              <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border">
                {taskItems.slice(0, 6).map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{t.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {t.project?.name ?? '—'}
                      </p>
                    </div>
                    <Badge variant="outline">{t.status.replaceAll('_', ' ')}</Badge>
                  </div>
                ))}
                {!taskItems.length ? (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    No tasks assigned to you.
                  </p>
                ) : null}
              </div>
            </MetricCard>
          ) : (
            <MetricCard title="How this works">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Follow projects, delivered work, and what’s next in{' '}
                <Link href="/app/progress" className="font-medium text-primary">
                  Progress
                </Link>
                . Comments go to High Level — you won’t see individual employees.
              </p>
            </MetricCard>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={EXPERIENCE_LABELS[role]}
        title={`${part}${firstName ? `, ${firstName}` : ''}`}
        description={COPY[role]}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/app/crm/deals">Pipeline</Link>
            </Button>
            <Button asChild>
              <Link href="/app/clients">
                <Plus className="h-4 w-4" />
                New client
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="Total clients"
          value={dash.data?.totalClients ?? '—'}
          delta={`${dash.data?.activeClients ?? 0} active`}
          icon={Users}
        />
        <StatsCard
          label="Leads"
          value={dash.data?.leads ?? '—'}
          delta="Open"
          icon={Users}
          delay={0.04}
        />
        <StatsCard
          label="Meetings ahead"
          value={dash.data?.upcomingMeetings?.length ?? 0}
          icon={Video}
          delay={0.08}
        />
        <StatsCard
          label="Forecast"
          value={dash.data ? money(dash.data.revenueForecast) : '—'}
          delta={`${dash.data?.wonDeals ?? 0} won · ${dash.data?.lostDeals ?? 0} lost`}
          icon={Handshake}
          delay={0.12}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <MetricCard
          title="Clients"
          className="xl:col-span-2"
          delay={0.05}
          action={
            <Link
              href="/app/clients"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {clients.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-2xl" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60">
              {(clients.data?.items ?? []).map((c) => (
                <Link
                  key={c.id}
                  href={`/app/clients/${c.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {c.companyName || c.industry || '—'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="outline">{c.priority}</Badge>
                    <Badge variant="secondary">{c.status.replaceAll('_', ' ')}</Badge>
                  </div>
                </Link>
              ))}
              {!clients.data?.items?.length ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No clients yet — create your first record.
                </p>
              ) : null}
            </div>
          )}
        </MetricCard>

        <MetricCard
          title="Calendar"
          delay={0.08}
          action={
            <Link href="/app/meetings" className="text-xs font-medium text-primary">
              Meetings
            </Link>
          }
        >
          <MiniCalendar events={calendarEvents} />
        </MetricCard>

        <MetricCard
          title="Pipeline"
          className="xl:col-span-2"
          delay={0.11}
          action={
            <Link
              href="/app/crm/deals"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary"
            >
              Open board <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-semibold tracking-tight">{money(openPipelineValue)}</p>
              <p className="text-xs text-muted-foreground">Open pipeline value</p>
            </div>
            <p className="text-[11px] text-muted-foreground">Deals per stage</p>
          </div>
          <SparkBars
            values={stageBars.length ? stageBars : [0, 0, 0, 0, 0, 0]}
            labels={(board.data ?? [])
              .filter((s) => s.key !== 'lost')
              .slice(0, 7)
              .map((s) => s.name.slice(0, 3))}
          />
          <div className="mt-5 space-y-2">
            {topDeals.map((deal) => (
              <div
                key={deal.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{deal.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {deal.client?.name ?? '—'} · {deal.stage}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-primary">
                  {money(Number(deal.amount || 0))}
                </span>
              </div>
            ))}
            {!topDeals.length ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No deals in the pipeline yet.
              </p>
            ) : null}
          </div>
        </MetricCard>

        <MetricCard
          title="Upcoming meetings"
          delay={0.14}
          action={
            <Link href="/app/meetings" className="text-xs font-medium text-primary">
              All
            </Link>
          }
        >
          {dash.data?.upcomingMeetings?.length ? (
            <ul className="space-y-2">
              {dash.data.upcomingMeetings.slice(0, 5).map((m) => (
                <li
                  key={m.id}
                  className="rounded-2xl border border-border/60 bg-muted/30 px-3 py-2.5"
                >
                  <p className="text-sm font-medium">{m.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatWhen(m.startsAt)}
                    {m.client ? ` · ${m.client.name}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No meetings scheduled</p>
          )}
          <div className="mt-4 rounded-2xl border border-border/60 bg-muted/15 p-3">
            <p className="mb-2 text-xs font-semibold">Activity trend</p>
            <AreaChart
              values={[
                dash.data?.recentActivities?.length ?? 0,
                Math.max(1, (dash.data?.leads ?? 0) + 1),
                dash.data?.activeClients ?? 1,
                Math.max(2, (dash.data?.wonDeals ?? 0) + 2),
                Math.max(1, (dash.data?.upcomingMeetings?.length ?? 0) + 1),
                Math.max(3, (dash.data?.totalClients ?? 0) - 1),
                Math.max(2, dash.data?.totalClients ?? 0),
              ]}
              height={110}
            />
          </div>
        </MetricCard>

        <MetricCard
          title="Recent activity"
          className="xl:col-span-3"
          delay={0.17}
          action={
            <Link href="/app/clients" className="text-xs font-medium text-primary">
              Clients
            </Link>
          }
        >
          <ActivityFeed
            items={(dash.data?.recentActivities ?? []).slice(0, 8).map((a) => ({
              id: a.id,
              title: a.title,
              meta: `${a.type}${a.client ? ` · ${a.client.name}` : ''} · ${formatWhen(a.occurredAt)}`,
              href: a.client ? `/app/clients/${a.client.id}` : '/app/clients',
            }))}
          />
        </MetricCard>
      </div>
    </div>
  );
}
