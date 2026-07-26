'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
} from '@hl/ui';
import { Building2, Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import {
  TENANT_STATUSES,
  formatDate,
  type Paginated,
  type PlatformPlan,
  type PlatformTenant,
  type TenantStatus,
} from '@/lib/platform-types';
import { Panel, StatCard } from '@/components/stat-card';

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

function slugFromName(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function TenantsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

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
    let items = tenants.data?.items ?? [];
    if (statusFilter) items = items.filter((t) => t.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(
        (t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
      );
    }
    return items;
  }, [tenants.data?.items, statusFilter, search]);

  const counts = useMemo(() => {
    const items = tenants.data?.items ?? [];
    return {
      total: items.length,
      active: items.filter((t) => t.status === 'ACTIVE').length,
      trial: items.filter((t) => t.status === 'TRIAL').length,
      suspended: items.filter((t) => t.status === 'SUSPENDED').length,
    };
  }, [tenants.data?.items]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Platform
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Companies</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Tenant agencies on the platform — create, review, and manage status.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          New company
        </Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total" value={counts.total} icon={Building2} />
        <StatCard label="Active" value={counts.active} />
        <StatCard label="Trial" value={counts.trial} />
        <StatCard label="Suspended" value={counts.suspended} />
      </div>

      <Panel title="All companies">
        <div className="mb-4 flex flex-wrap gap-2">
          <Input
            className="max-w-xs"
            placeholder="Search companies…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <NativeSelect
            className="h-10 w-[160px]"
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
        </div>

        {tenants.isError ? (
          <p className="text-sm text-red-600">
            {(tenants.error as Error).message || 'Failed to load companies'}
          </p>
        ) : tenants.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border/60">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Users</th>
                  <th className="px-4 py-3 font-medium">Subscription</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium">Update</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} className="border-b border-border/50 last:border-0">
                    <td className="px-4 py-3">
                      <Link href={`/tenants/${t.id}`} className="group">
                        <p className="font-medium group-hover:underline">{t.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{t.slug}</p>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_VARIANT[t.status] ?? 'secondary'}>{t.status}</Badge>
                    </td>
                    <td className="px-4 py-3">{t.plan?.name ?? '—'}</td>
                    <td className="px-4 py-3">{t._count?.users ?? 0}</td>
                    <td className="px-4 py-3">
                      {t.subscriptions?.[0] ? (
                        <Badge variant="outline">
                          {t.subscriptions[0].status.replaceAll('_', ' ')}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(t.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <NativeSelect
                          className="h-8 w-[130px]"
                          value={t.status}
                          disabled={statusMutation.isPending}
                          onChange={(e) =>
                            statusMutation.mutate({
                              id: t.id,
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
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/tenants/${t.id}`}>Open</Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!rows.length ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      No companies match your filters.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create company</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
          >
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                placeholder="Northstar Agency"
                {...form.register('name')}
                onChange={(e) => {
                  const next = e.target.value;
                  const prevSlug = slugFromName(form.getValues('name'));
                  form.setValue('name', next, { shouldValidate: true });
                  const currentSlug = form.getValues('slug');
                  if (!currentSlug || currentSlug === prevSlug) {
                    form.setValue('slug', slugFromName(next), { shouldValidate: true });
                  }
                }}
              />
              {form.formState.errors.name ? (
                <p className="text-xs text-red-600">{form.formState.errors.name.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" placeholder="northstar" {...form.register('slug')} />
              {form.formState.errors.slug ? (
                <p className="text-xs text-red-600">{form.formState.errors.slug.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="planCode">Plan</Label>
              <NativeSelect id="planCode" {...form.register('planCode')}>
                {(plans.data ?? [{ code: 'starter', name: 'Starter' }]).map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {createMutation.isError ? (
              <p className="text-sm text-red-600">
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
        </DialogContent>
      </Dialog>
    </div>
  );
}
