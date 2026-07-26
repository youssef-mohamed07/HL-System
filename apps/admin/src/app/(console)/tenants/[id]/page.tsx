'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, Label, NativeSelect } from '@hl/ui';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import {
  SUB_STATUSES,
  TENANT_STATUSES,
  formatDate,
  formatWhen,
  type PlatformPlan,
  type PlatformTenant,
  type SubscriptionStatus,
  type TenantStatus,
} from '@/lib/platform-types';
import { Panel, StatCard } from '@/components/stat-card';

export default function TenantDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [status, setStatus] = useState<TenantStatus>('TRIAL');
  const [planCode, setPlanCode] = useState('');

  const tenant = useQuery({
    queryKey: ['platform-tenant', id, accessToken],
    enabled: Boolean(accessToken && id),
    queryFn: () =>
      apiFetch<PlatformTenant>(`/platform/tenants/${id}`, { accessToken: accessToken! }),
  });

  const plans = useQuery({
    queryKey: ['platform-plans', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<PlatformPlan[]>('/platform/plans', { accessToken: accessToken! }),
  });

  useEffect(() => {
    if (!tenant.data) return;
    setName(tenant.data.name);
    setStatus(tenant.data.status);
    setPlanCode(tenant.data.plan?.code ?? '');
  }, [tenant.data]);

  const invalidate = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['platform-tenant', id] }),
      qc.invalidateQueries({ queryKey: ['platform-tenants'] }),
      qc.invalidateQueries({ queryKey: ['platform-overview'] }),
      qc.invalidateQueries({ queryKey: ['platform-subscriptions'] }),
      qc.invalidateQueries({ queryKey: ['platform-tenant-users'] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: (payload?: { name?: string; status?: TenantStatus; planCode?: string }) =>
      apiFetch(`/platform/tenants/${id}`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({
          name: payload?.name ?? name,
          status: payload?.status ?? status,
          ...((payload?.planCode ?? planCode) ? { planCode: payload?.planCode ?? planCode } : {}),
        }),
      }),
    onSuccess: invalidate,
  });

  const subMutation = useMutation({
    mutationFn: (input: {
      subscriptionId: string;
      status?: SubscriptionStatus;
      planCode?: string;
      extendDays?: number;
    }) =>
      apiFetch(`/platform/subscriptions/${input.subscriptionId}`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({
          ...(input.status ? { status: input.status } : {}),
          ...(input.planCode ? { planCode: input.planCode } : {}),
          ...(input.extendDays ? { extendDays: input.extendDays } : {}),
        }),
      }),
    onSuccess: invalidate,
  });

  const userMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      apiFetch(`/platform/users/${userId}/status`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: invalidate,
  });

  const data = tenant.data;
  const latestSub = data?.subscriptions?.[0];
  const dirty = useMemo(() => {
    if (!data) return false;
    return name !== data.name || status !== data.status || planCode !== (data.plan?.code ?? '');
  }, [data, name, status, planCode]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
            <Link href="/tenants">
              <ArrowLeft className="h-4 w-4" />
              All companies
            </Link>
          </Button>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            {data?.name ?? 'Company'}
          </h1>
          <p className="mt-1 font-mono text-sm text-muted-foreground">{data?.slug}</p>
        </div>
        {data ? <Badge variant="secondary">{data.status}</Badge> : null}
      </header>

      {tenant.isError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {(tenant.error as Error).message}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Users" value={data?._count?.users ?? '…'} />
        <StatCard label="Clients" value={data?._count?.crmClients ?? '…'} />
        <StatCard label="Projects" value={data?._count?.projects ?? '…'} />
        <StatCard label="Files" value={data?._count?.files ?? '…'} />
        <StatCard label="Tickets" value={data?._count?.supportTickets ?? '…'} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Company controls">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Status</Label>
                <NativeSelect
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TenantStatus)}
                >
                  {TENANT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-2">
                <Label>Plan</Label>
                <NativeSelect value={planCode} onChange={(e) => setPlanCode(e.target.value)}>
                  <option value="">No plan</option>
                  {(plans.data ?? []).map((p) => (
                    <option key={p.id} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!dirty || saveMutation.isPending}
                onClick={() => saveMutation.mutate(undefined)}
              >
                {saveMutation.isPending ? 'Saving…' : 'Save changes'}
              </Button>
              <Button
                variant="destructive"
                disabled={status === 'SUSPENDED' || saveMutation.isPending}
                onClick={() => {
                  setStatus('SUSPENDED');
                  saveMutation.mutate({ status: 'SUSPENDED' });
                }}
              >
                Suspend
              </Button>
              <Button
                variant="outline"
                disabled={status === 'ACTIVE' || saveMutation.isPending}
                onClick={() => {
                  setStatus('ACTIVE');
                  saveMutation.mutate({ status: 'ACTIVE' });
                }}
              >
                Activate
              </Button>
            </div>
            {saveMutation.isError ? (
              <p className="text-sm text-red-600">{(saveMutation.error as Error).message}</p>
            ) : null}
            {saveMutation.isSuccess ? <p className="text-sm text-emerald-700">Saved.</p> : null}
            <p className="text-xs text-muted-foreground">Created {formatWhen(data?.createdAt)}</p>
          </div>
        </Panel>

        <Panel title="Subscription controls">
          {latestSub ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{latestSub.plan?.name ?? data?.plan?.name ?? '—'}</Badge>
                <Badge variant="secondary">{latestSub.status}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Period {formatDate(latestSub.currentPeriodStart)} →{' '}
                {formatDate(latestSub.currentPeriodEnd)}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Billing status</Label>
                  <NativeSelect
                    value={latestSub.status}
                    disabled={subMutation.isPending}
                    onChange={(e) =>
                      subMutation.mutate({
                        subscriptionId: latestSub.id,
                        status: e.target.value as SubscriptionStatus,
                      })
                    }
                  >
                    {SUB_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-2">
                  <Label>Change plan</Label>
                  <NativeSelect
                    value={latestSub.plan?.code ?? data?.plan?.code ?? ''}
                    disabled={subMutation.isPending}
                    onChange={(e) =>
                      subMutation.mutate({
                        subscriptionId: latestSub.id,
                        planCode: e.target.value,
                      })
                    }
                  >
                    {(plans.data ?? []).map((p) => (
                      <option key={p.id} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {[7, 14, 30].map((days) => (
                  <Button
                    key={days}
                    variant="outline"
                    size="sm"
                    disabled={subMutation.isPending}
                    onClick={() =>
                      subMutation.mutate({
                        subscriptionId: latestSub.id,
                        extendDays: days,
                      })
                    }
                  >
                    Extend +{days}d
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={subMutation.isPending}
                  onClick={() =>
                    subMutation.mutate({
                      subscriptionId: latestSub.id,
                      status: 'CANCELLED',
                    })
                  }
                >
                  Cancel sub
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={subMutation.isPending}
                  onClick={() =>
                    subMutation.mutate({
                      subscriptionId: latestSub.id,
                      status: 'ACTIVE',
                    })
                  }
                >
                  Mark active
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No subscription on this company.</p>
          )}
        </Panel>
      </div>

      <Panel title="Users in this company">
        <div className="overflow-x-auto rounded-2xl border border-border/60">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Roles</th>
                <th className="px-4 py-3 font-medium">Last login</th>
                <th className="px-4 py-3 font-medium">Control</th>
              </tr>
            </thead>
            <tbody>
              {(data?.users ?? []).map((u) => (
                <tr key={u.id} className="border-b border-border/50 last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium">
                      {u.firstName} {u.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.userRoles.map((r) => (
                        <Badge key={r.role.key} variant="outline">
                          {r.role.name}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatWhen(u.lastLoginAt)}</td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant={u.isActive ? 'outline' : 'default'}
                      disabled={userMutation.isPending}
                      onClick={() => userMutation.mutate({ userId: u.id, isActive: !u.isActive })}
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
              {!data?.users?.length ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">
                    No users in this company.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
