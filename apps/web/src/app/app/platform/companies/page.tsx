'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  NativeSelect,
} from '@hl/ui';
import { Building2, Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import {
  TENANT_STATUSES,
  formatWhen,
  type PlatformPlan,
  type PlatformTenant,
  type TenantStatus,
} from '@/lib/platform-types';
import { PageHeader } from '@/components/os/page-header';
import { ResourceTable } from '@/components/os/data-table';
import { StatsCard } from '@/components/os/stats-card';

const schema = z.object({
  name: z.string().min(2, 'Name is required'),
  slug: z
    .string()
    .min(2, 'Slug is required')
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens'),
  planCode: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const STATUS_VARIANT: Record<
  TenantStatus,
  'default' | 'secondary' | 'success' | 'warning' | 'destructive'
> = {
  ACTIVE: 'success',
  TRIAL: 'warning',
  SUSPENDED: 'destructive',
  CANCELLED: 'secondary',
};

export default function PlatformCompaniesPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');

  const tenants = useQuery({
    queryKey: ['platform-tenants', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<PlatformTenant>>('/platform/tenants?page=1&limit=100', {
        accessToken: accessToken!,
      }),
  });

  const plans = useQuery({
    queryKey: ['platform-plans', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<PlatformPlan[]>('/platform/plans', { accessToken: accessToken! }),
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', slug: '', planCode: 'starter' },
  });

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiFetch('/platform/tenants', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          name: values.name,
          slug: values.slug,
          ...(values.planCode ? { planCode: values.planCode } : {}),
        }),
      }),
    onSuccess: async () => {
      setOpen(false);
      form.reset({ name: '', slug: '', planCode: 'starter' });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['platform-tenants'] }),
        qc.invalidateQueries({ queryKey: ['platform-overview'] }),
        qc.invalidateQueries({ queryKey: ['platform-subscriptions'] }),
      ]);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TenantStatus }) =>
      apiFetch(`/platform/tenants/${id}/status`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ status }),
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['platform-tenants'] }),
        qc.invalidateQueries({ queryKey: ['platform-overview'] }),
      ]);
    },
  });

  const rows = useMemo(() => {
    const items = tenants.data?.items ?? [];
    if (!statusFilter) return items;
    return items.filter((t) => t.status === statusFilter);
  }, [tenants.data?.items, statusFilter]);

  const counts = useMemo(() => {
    const items = tenants.data?.items ?? [];
    return {
      total: items.length,
      active: items.filter((t) => t.status === 'ACTIVE').length,
      trial: items.filter((t) => t.status === 'TRIAL').length,
      suspended: items.filter((t) => t.status === 'SUSPENDED').length,
    };
  }, [tenants.data?.items]);

  const columns = useMemo<ColumnDef<PlatformTenant, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Company',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium">{row.original.name}</p>
            <p className="truncate text-xs text-muted-foreground">{row.original.slug}</p>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={STATUS_VARIANT[row.original.status] ?? 'secondary'}>
            {row.original.status}
          </Badge>
        ),
      },
      {
        id: 'plan',
        header: 'Plan',
        cell: ({ row }) => row.original.plan?.name ?? '—',
      },
      {
        id: 'users',
        header: 'Users',
        cell: ({ row }) => row.original._count?.users ?? 0,
      },
      {
        id: 'subscription',
        header: 'Subscription',
        cell: ({ row }) => {
          const sub = row.original.subscriptions?.[0];
          return sub ? <Badge variant="outline">{sub.status.replaceAll('_', ' ')}</Badge> : '—';
        },
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => formatWhen(row.original.createdAt),
      },
      {
        id: 'actions',
        header: 'Update status',
        cell: ({ row }) => (
          <NativeSelect
            className="h-8 w-[140px]"
            value={row.original.status}
            disabled={statusMutation.isPending}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) =>
              statusMutation.mutate({
                id: row.original.id,
                status: e.target.value as TenantStatus,
              })
            }
          >
            {TENANT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
        ),
      },
    ],
    [statusMutation],
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Platform"
        title="Companies"
        description="Tenant agencies on the High Level platform — create, review, and manage status."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            New company
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Total" value={counts.total} icon={Building2} />
        <StatsCard label="Active" value={counts.active} delay={0.04} />
        <StatsCard label="Trial" value={counts.trial} delay={0.08} />
        <StatsCard label="Suspended" value={counts.suspended} delay={0.12} />
      </div>

      <ResourceTable
        columns={columns}
        data={rows}
        loading={tenants.isLoading}
        searchKey="name"
        searchPlaceholder="Search companies…"
        emptyTitle="No companies yet"
        emptyDescription="Provision the first tenant agency to get started."
        enableSelection={false}
        pageSize={15}
        toolbar={
          <NativeSelect
            className="h-9 w-[160px]"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {TENANT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
        }
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create company</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              className="space-y-4"
              onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Northstar Agency"
                        {...field}
                        onChange={(e) => {
                          const next = e.target.value;
                          const prevSlug = slugFromName(field.value);
                          field.onChange(next);
                          const currentSlug = form.getValues('slug');
                          const auto = slugFromName(next);
                          if (!currentSlug || currentSlug === prevSlug) {
                            form.setValue('slug', auto, { shouldValidate: true });
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Slug</FormLabel>
                    <FormControl>
                      <Input placeholder="northstar" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="planCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Plan</FormLabel>
                    <FormControl>
                      <NativeSelect {...field}>
                        {(plans.data ?? [{ code: 'starter', name: 'Starter' }]).map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {createMutation.isError ? (
                <p className="text-sm text-destructive">
                  {(createMutation.error as Error).message || 'Could not create company'}
                </p>
              ) : null}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating…' : 'Create'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function slugFromName(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
