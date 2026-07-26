'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Badge, NativeSelect } from '@hl/ui';
import { Shield, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { formatWhen, type PlatformOperator, type PlatformTenantUser } from '@/lib/platform-types';
import { PageHeader } from '@/components/os/page-header';
import { ResourceTable } from '@/components/os/data-table';
import { StatsCard } from '@/components/os/stats-card';

export default function PlatformUsersPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [scope, setScope] = useState<'tenant' | 'platform'>('tenant');
  const [activeOnly, setActiveOnly] = useState(false);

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

  const tenantRows = useMemo(() => {
    const items = tenantUsers.data?.items ?? [];
    return activeOnly ? items.filter((u) => u.isActive) : items;
  }, [tenantUsers.data?.items, activeOnly]);

  const operatorRows = useMemo(() => {
    const items = operators.data ?? [];
    return activeOnly ? items.filter((u) => u.isActive) : items;
  }, [operators.data, activeOnly]);

  const tenantColumns = useMemo<ColumnDef<PlatformTenantUser, unknown>[]>(
    () => [
      {
        id: 'name',
        header: 'User',
        accessorFn: (row) => `${row.firstName} ${row.lastName}`,
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium">
              {row.original.firstName} {row.original.lastName}
            </p>
            <p className="truncate text-xs text-muted-foreground">{row.original.email}</p>
          </div>
        ),
      },
      {
        id: 'tenant',
        header: 'Company',
        accessorFn: (row) => row.tenant.name,
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate text-sm">{row.original.tenant.name}</p>
            <p className="truncate text-xs text-muted-foreground">{row.original.tenant.slug}</p>
          </div>
        ),
      },
      {
        id: 'roles',
        header: 'Roles',
        cell: ({ row }) => {
          const roles = row.original.userRoles.map((r) => r.role.name);
          if (!roles.length) return '—';
          return (
            <div className="flex flex-wrap gap-1">
              {roles.map((role) => (
                <Badge key={role} variant="outline">
                  {role}
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        id: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? 'success' : 'secondary'}>
            {row.original.isActive ? 'Active' : 'Inactive'}
          </Badge>
        ),
      },
      {
        accessorKey: 'lastLoginAt',
        header: 'Last login',
        cell: ({ row }) => formatWhen(row.original.lastLoginAt),
      },
    ],
    [],
  );

  const operatorColumns = useMemo<ColumnDef<PlatformOperator, unknown>[]>(
    () => [
      {
        id: 'name',
        header: 'Operator',
        accessorFn: (row) => `${row.firstName} ${row.lastName}`,
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium">
              {row.original.firstName} {row.original.lastName}
            </p>
            <p className="truncate text-xs text-muted-foreground">{row.original.email}</p>
          </div>
        ),
      },
      {
        id: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? 'success' : 'secondary'}>
            {row.original.isActive ? 'Active' : 'Inactive'}
          </Badge>
        ),
      },
      {
        accessorKey: 'lastLoginAt',
        header: 'Last login',
        cell: ({ row }) => formatWhen(row.original.lastLoginAt),
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => formatWhen(row.original.createdAt),
      },
    ],
    [],
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Platform"
        title="Users"
        description="Platform operators and tenant users across every agency."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatsCard label="Tenant users" value={tenantUsers.data?.total ?? '—'} icon={Users} />
        <StatsCard
          label="Platform operators"
          value={operators.data?.length ?? '—'}
          icon={Shield}
          delay={0.05}
        />
        <StatsCard
          label="Active tenant users"
          value={(tenantUsers.data?.items ?? []).filter((u) => u.isActive).length}
          delay={0.1}
        />
      </div>

      {scope === 'tenant' ? (
        <ResourceTable
          columns={tenantColumns}
          data={tenantRows}
          loading={tenantUsers.isLoading}
          searchPlaceholder="Search users…"
          emptyTitle="No tenant users"
          emptyDescription="Users appear after agencies invite their teams."
          enableSelection={false}
          pageSize={12}
          toolbar={
            <>
              <NativeSelect
                className="h-9 w-[170px]"
                value={scope}
                onChange={(e) => setScope(e.target.value as 'tenant' | 'platform')}
              >
                <option value="tenant">Tenant users</option>
                <option value="platform">Platform operators</option>
              </NativeSelect>
              <NativeSelect
                className="h-9 w-[140px]"
                value={activeOnly ? 'active' : 'all'}
                onChange={(e) => setActiveOnly(e.target.value === 'active')}
              >
                <option value="all">All statuses</option>
                <option value="active">Active only</option>
              </NativeSelect>
            </>
          }
        />
      ) : (
        <ResourceTable
          columns={operatorColumns}
          data={operatorRows}
          loading={operators.isLoading}
          searchPlaceholder="Search operators…"
          emptyTitle="No platform operators"
          emptyDescription="Seed or create a platform admin to manage the infrastructure."
          enableSelection={false}
          pageSize={12}
          toolbar={
            <>
              <NativeSelect
                className="h-9 w-[170px]"
                value={scope}
                onChange={(e) => setScope(e.target.value as 'tenant' | 'platform')}
              >
                <option value="tenant">Tenant users</option>
                <option value="platform">Platform operators</option>
              </NativeSelect>
              <NativeSelect
                className="h-9 w-[140px]"
                value={activeOnly ? 'active' : 'all'}
                onChange={(e) => setActiveOnly(e.target.value === 'active')}
              >
                <option value="all">All statuses</option>
                <option value="active">Active only</option>
              </NativeSelect>
            </>
          }
        />
      )}
    </div>
  );
}
