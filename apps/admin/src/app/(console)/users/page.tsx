'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, NativeSelect } from '@hl/ui';
import { Shield, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import {
  formatWhen,
  type Paginated,
  type PlatformOperator,
  type PlatformTenantUser,
} from '@/lib/platform-types';
import { Panel, StatCard } from '@/components/stat-card';

export default function UsersPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const currentUser = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [scope, setScope] = useState<'tenant' | 'platform'>('tenant');
  const [activeOnly, setActiveOnly] = useState(false);
  const [search, setSearch] = useState('');

  const operators = useQuery({
    queryKey: ['platform-operators', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<PlatformOperator[]>('/platform/users/platform', { accessToken: accessToken! }),
  });

  const tenantUsers = useQuery({
    queryKey: ['platform-tenant-users', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<PlatformTenantUser>>('/platform/users?page=1&limit=100', {
        accessToken: accessToken!,
      }),
  });

  const tenantMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch(`/platform/users/${id}/status`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['platform-tenant-users'] }),
        qc.invalidateQueries({ queryKey: ['platform-overview'] }),
      ]);
    },
  });

  const operatorMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch(`/platform/users/platform/${id}/status`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['platform-operators'] }),
        qc.invalidateQueries({ queryKey: ['platform-overview'] }),
      ]);
    },
  });

  const tenantRows = useMemo(() => {
    let items = tenantUsers.data?.items ?? [];
    if (activeOnly) items = items.filter((u) => u.isActive);
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
          (u.tenant?.name ?? '').toLowerCase().includes(q),
      );
    }
    return items;
  }, [tenantUsers.data?.items, activeOnly, search]);

  const operatorRows = useMemo(() => {
    let items = operators.data ?? [];
    if (activeOnly) items = items.filter((u) => u.isActive);
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          `${u.firstName} ${u.lastName}`.toLowerCase().includes(q),
      );
    }
    return items;
  }, [operators.data, activeOnly, search]);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          Platform
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Users</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Activate or deactivate tenant users and platform operators across the whole system.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Tenant users"
          value={tenantUsers.data?.total ?? (tenantUsers.isLoading ? '…' : 0)}
          icon={Users}
        />
        <StatCard
          label="Platform operators"
          value={operators.data?.length ?? (operators.isLoading ? '…' : 0)}
          icon={Shield}
        />
        <StatCard
          label="Active tenant users"
          value={(tenantUsers.data?.items ?? []).filter((u) => u.isActive).length}
        />
      </div>

      <Panel title={scope === 'tenant' ? 'Tenant directory' : 'Platform operators'}>
        <div className="mb-4 flex flex-wrap gap-2">
          <Input
            className="max-w-xs"
            placeholder="Search users…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <NativeSelect
            className="h-10 w-[170px]"
            value={scope}
            onChange={(e) => setScope(e.target.value as 'tenant' | 'platform')}
          >
            <option value="tenant">Tenant users</option>
            <option value="platform">Platform operators</option>
          </NativeSelect>
          <NativeSelect
            className="h-10 w-[140px]"
            value={activeOnly ? 'active' : 'all'}
            onChange={(e) => setActiveOnly(e.target.value === 'active')}
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
          </NativeSelect>
        </div>

        {scope === 'tenant' ? (
          tenantUsers.isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border/60">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">User</th>
                    <th className="px-4 py-3 font-medium">Company</th>
                    <th className="px-4 py-3 font-medium">Roles</th>
                    <th className="px-4 py-3 font-medium">Last login</th>
                    <th className="px-4 py-3 font-medium">Control</th>
                  </tr>
                </thead>
                <tbody>
                  {tenantRows.map((u) => (
                    <tr key={u.id} className="border-b border-border/50 last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {u.firstName} {u.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        {u.tenant ? (
                          <Link href={`/tenants/${u.tenant.id}`} className="hover:underline">
                            <p>{u.tenant.name}</p>
                            <p className="text-xs text-muted-foreground">{u.tenant.slug}</p>
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {u.userRoles.length
                            ? u.userRoles.map((r) => (
                                <Badge key={r.role.key} variant="outline">
                                  {r.role.name}
                                </Badge>
                              ))
                            : '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatWhen(u.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Badge variant={u.isActive ? 'success' : 'secondary'}>
                            {u.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                          <Button
                            size="sm"
                            variant={u.isActive ? 'outline' : 'default'}
                            disabled={tenantMutation.isPending}
                            onClick={() =>
                              tenantMutation.mutate({ id: u.id, isActive: !u.isActive })
                            }
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!tenantRows.length ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                        No tenant users found.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          )
        ) : operators.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border/60">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Operator</th>
                  <th className="px-4 py-3 font-medium">Last login</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium">Control</th>
                </tr>
              </thead>
              <tbody>
                {operatorRows.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="border-b border-border/50 last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {u.firstName} {u.lastName}
                          {isSelf ? (
                            <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                          ) : null}
                        </p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatWhen(u.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatWhen(u.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Badge variant={u.isActive ? 'success' : 'secondary'}>
                            {u.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                          <Button
                            size="sm"
                            variant={u.isActive ? 'outline' : 'default'}
                            disabled={operatorMutation.isPending || (isSelf && u.isActive)}
                            onClick={() =>
                              operatorMutation.mutate({ id: u.id, isActive: !u.isActive })
                            }
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
