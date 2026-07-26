'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Badge, NativeSelect } from '@hl/ui';
import { CreditCard } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import {
  formatWhen,
  type PlatformPlan,
  type PlatformSubscription,
  type SubscriptionStatus,
} from '@/lib/platform-types';
import { PageHeader } from '@/components/os/page-header';
import { ResourceTable } from '@/components/os/data-table';
import { MetricCard, StatsCard } from '@/components/os/stats-card';

const SUB_STATUSES: SubscriptionStatus[] = ['ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELLED'];

const STATUS_VARIANT: Record<
  SubscriptionStatus,
  'default' | 'secondary' | 'success' | 'warning' | 'destructive'
> = {
  ACTIVE: 'success',
  TRIALING: 'warning',
  PAST_DUE: 'destructive',
  CANCELLED: 'secondary',
};

export default function PlatformSubscriptionsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [statusFilter, setStatusFilter] = useState('');

  const subscriptions = useQuery({
    queryKey: ['platform-subscriptions', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<PlatformSubscription>>('/platform/subscriptions?page=1&limit=100', {
        accessToken: accessToken!,
      }),
  });

  const plans = useQuery({
    queryKey: ['platform-plans', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<PlatformPlan[]>('/platform/plans', { accessToken: accessToken! }),
  });

  const rows = useMemo(() => {
    const items = subscriptions.data?.items ?? [];
    if (!statusFilter) return items;
    return items.filter((s) => s.status === statusFilter);
  }, [subscriptions.data?.items, statusFilter]);

  const counts = useMemo(() => {
    const items = subscriptions.data?.items ?? [];
    return {
      total: items.length,
      active: items.filter((s) => s.status === 'ACTIVE').length,
      trialing: items.filter((s) => s.status === 'TRIALING').length,
      pastDue: items.filter((s) => s.status === 'PAST_DUE').length,
    };
  }, [subscriptions.data?.items]);

  const columns = useMemo<ColumnDef<PlatformSubscription, unknown>[]>(
    () => [
      {
        id: 'company',
        header: 'Company',
        accessorFn: (row) => row.tenant.name,
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium">{row.original.tenant.name}</p>
            <p className="truncate text-xs text-muted-foreground">{row.original.tenant.slug}</p>
          </div>
        ),
      },
      {
        id: 'plan',
        header: 'Plan',
        accessorFn: (row) => row.plan.name,
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.plan.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.plan.code}</p>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={STATUS_VARIANT[row.original.status] ?? 'secondary'}>
            {row.original.status.replaceAll('_', ' ')}
          </Badge>
        ),
      },
      {
        id: 'period',
        header: 'Current period',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {formatWhen(row.original.currentPeriodStart)} →{' '}
            {formatWhen(row.original.currentPeriodEnd)}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Started',
        cell: ({ row }) => formatWhen(row.original.createdAt),
      },
    ],
    [],
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Platform"
        title="Subscriptions"
        description="Billing status across tenant agencies and the plans they run on."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Subscriptions" value={counts.total} icon={CreditCard} />
        <StatsCard label="Active" value={counts.active} delay={0.04} />
        <StatsCard label="Trialing" value={counts.trialing} delay={0.08} />
        <StatsCard label="Past due" value={counts.pastDue} delay={0.12} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ResourceTable
            columns={columns}
            data={rows}
            loading={subscriptions.isLoading}
            searchPlaceholder="Search companies or plans…"
            emptyTitle="No subscriptions"
            emptyDescription="Subscriptions appear when companies are provisioned with a plan."
            enableSelection={false}
            pageSize={12}
            toolbar={
              <NativeSelect
                className="h-9 w-[160px]"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All statuses</option>
                {SUB_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replaceAll('_', ' ')}
                  </option>
                ))}
              </NativeSelect>
            }
          />
        </div>

        <MetricCard title="Plans" delay={0.08}>
          <div className="space-y-3">
            {(plans.data ?? []).map((plan) => (
              <div
                key={plan.id}
                className="rounded-2xl border border-border/60 bg-muted/20 px-3 py-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{plan.name}</p>
                    <p className="text-xs text-muted-foreground">{plan.code}</p>
                  </div>
                  <Badge variant={plan.isActive ? 'success' : 'secondary'}>
                    {plan.isActive ? 'Active' : 'Off'}
                  </Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {plan.maxUsers} users · {plan.maxStorageGb} GB
                </p>
              </div>
            ))}
            {!plans.data?.length && !plans.isLoading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No plans configured.</p>
            ) : null}
          </div>
        </MetricCard>
      </div>
    </div>
  );
}
