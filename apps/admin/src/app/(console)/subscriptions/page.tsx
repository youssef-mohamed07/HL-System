'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, NativeSelect } from '@hl/ui';
import { CreditCard } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import {
  SUB_STATUSES,
  formatDate,
  type Paginated,
  type PlatformPlan,
  type PlatformSubscription,
  type SubscriptionStatus,
} from '@/lib/platform-types';
import { Panel, StatCard } from '@/components/stat-card';

const STATUS_VARIANT: Record<
  SubscriptionStatus,
  'default' | 'secondary' | 'success' | 'warning' | 'destructive'
> = {
  ACTIVE: 'success',
  TRIALING: 'warning',
  PAST_DUE: 'destructive',
  CANCELLED: 'secondary',
};

export default function SubscriptionsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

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

  const mutation = useMutation({
    mutationFn: (input: {
      id: string;
      status?: SubscriptionStatus;
      planCode?: string;
      extendDays?: number;
    }) =>
      apiFetch(`/platform/subscriptions/${input.id}`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({
          ...(input.status ? { status: input.status } : {}),
          ...(input.planCode ? { planCode: input.planCode } : {}),
          ...(input.extendDays ? { extendDays: input.extendDays } : {}),
        }),
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['platform-subscriptions'] }),
        qc.invalidateQueries({ queryKey: ['platform-tenants'] }),
        qc.invalidateQueries({ queryKey: ['platform-overview'] }),
      ]);
    },
  });

  const rows = useMemo(() => {
    let items = subscriptions.data?.items ?? [];
    if (statusFilter) items = items.filter((s) => s.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(
        (s) =>
          s.tenant.name.toLowerCase().includes(q) ||
          s.tenant.slug.toLowerCase().includes(q) ||
          s.plan.name.toLowerCase().includes(q),
      );
    }
    return items;
  }, [subscriptions.data?.items, statusFilter, search]);

  const counts = useMemo(() => {
    const items = subscriptions.data?.items ?? [];
    return {
      total: items.length,
      active: items.filter((s) => s.status === 'ACTIVE').length,
      trialing: items.filter((s) => s.status === 'TRIALING').length,
      pastDue: items.filter((s) => s.status === 'PAST_DUE').length,
    };
  }, [subscriptions.data?.items]);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          Platform
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Subscriptions</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Change plan, extend trial, cancel, or reactivate any agency billing period.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Subscriptions" value={counts.total} icon={CreditCard} />
        <StatCard label="Active" value={counts.active} />
        <StatCard label="Trialing" value={counts.trialing} />
        <StatCard label="Past due" value={counts.pastDue} />
      </div>

      <Panel title="Billing controls">
        <div className="mb-4 flex flex-wrap gap-2">
          <Input
            className="max-w-xs"
            placeholder="Search companies or plans…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <NativeSelect
            className="h-10 w-[160px]"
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
        </div>

        {subscriptions.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border/60">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Period</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} className="border-b border-border/50 last:border-0">
                    <td className="px-4 py-3">
                      <Link href={`/tenants/${s.tenant.id}`} className="hover:underline">
                        <p className="font-medium">{s.tenant.name}</p>
                        <p className="text-xs text-muted-foreground">{s.tenant.slug}</p>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <NativeSelect
                        className="h-8 w-[140px]"
                        value={s.plan.code}
                        disabled={mutation.isPending}
                        onChange={(e) => mutation.mutate({ id: s.id, planCode: e.target.value })}
                      >
                        {(plans.data ?? [s.plan]).map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Badge variant={STATUS_VARIANT[s.status] ?? 'secondary'}>
                          {s.status.replaceAll('_', ' ')}
                        </Badge>
                        <NativeSelect
                          className="h-8 w-[130px]"
                          value={s.status}
                          disabled={mutation.isPending}
                          onChange={(e) =>
                            mutation.mutate({
                              id: s.id,
                              status: e.target.value as SubscriptionStatus,
                            })
                          }
                        >
                          {SUB_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDate(s.currentPeriodStart)} → {formatDate(s.currentPeriodEnd)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {[7, 30].map((days) => (
                          <Button
                            key={days}
                            size="sm"
                            variant="outline"
                            disabled={mutation.isPending}
                            onClick={() => mutation.mutate({ id: s.id, extendDays: days })}
                          >
                            +{days}d
                          </Button>
                        ))}
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/tenants/${s.tenant.id}`}>Open</Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!rows.length ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      No subscriptions found.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
