'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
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
  Textarea,
} from '@hl/ui';
import { Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { isClientRole, resolveExperienceRole } from '@/lib/agency-experience';
import { PageHeader } from '@/components/os/page-header';
import { ResourceTable } from '@/components/os/data-table';
import { StatsCard } from '@/components/os/stats-card';
import { MetricCard } from '@/components/os/stats-card';

type ProjectRow = {
  id: string;
  name: string;
  status: string;
  description?: string | null;
  dueDate?: string | null;
  client?: { id: string; name: string; companyName?: string | null };
  owner?: { firstName?: string; lastName?: string } | null;
  _count?: { members: number; tasks: number; deliverables: number };
};

const STATUSES = ['DRAFT', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];

export default function ProjectsPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canManage = useAuthStore((s) => s.can('project:write'));
  const client = isClientRole(resolveExperienceRole(user));
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    clientId: '',
    description: '',
    status: 'ACTIVE',
    dueDate: '',
  });

  const projects = useQuery({
    queryKey: ['projects', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<ProjectRow>>('/projects?limit=100', { accessToken: accessToken! }),
  });

  const clients = useQuery({
    queryKey: ['projects-clients', accessToken],
    enabled: Boolean(accessToken) && open,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/projects', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          name: form.name,
          clientId: form.clientId,
          description: form.description || undefined,
          status: form.status,
          dueDate: form.dueDate || undefined,
        }),
      }),
    onSuccess: (row: { id: string }) => {
      setOpen(false);
      setForm({ name: '', clientId: '', description: '', status: 'ACTIVE', dueDate: '' });
      qc.invalidateQueries({ queryKey: ['projects'] });
      router.push(`/app/projects/${row.id}`);
    },
  });

  const columns = useMemo<ColumnDef<ProjectRow, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Project',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.client?.name ?? '—'}
              {row.original.client?.companyName ? ` · ${row.original.client.companyName}` : ''}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ getValue }) => (
          <Badge variant="outline">{String(getValue()).replaceAll('_', ' ')}</Badge>
        ),
      },
      {
        id: 'team',
        header: 'People',
        cell: ({ row }) => (
          <span className="text-sm">
            {row.original._count?.members ?? 0} members · {row.original._count?.tasks ?? 0} tasks
          </span>
        ),
      },
      {
        id: 'due',
        header: 'Due',
        cell: ({ row }) =>
          row.original.dueDate ? new Date(row.original.dueDate).toLocaleDateString() : '—',
      },
    ],
    [],
  );

  const items = projects.data?.items ?? [];
  const active = items.filter((p) => p.status === 'ACTIVE').length;

  if (client) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Client"
          title="Your projects"
          description="Everything High Level is working on for you. Open progress to leave comments."
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <StatsCard label="Projects" value={items.length} />
          <StatsCard label="Active" value={active} delay={0.04} />
          <StatsCard
            label="Deliverables"
            value={items.reduce((sum, p) => sum + (p._count?.deliverables ?? 0), 0)}
            delay={0.08}
          />
        </div>
        <MetricCard title="Projects with High Level">
          <div className="grid gap-3 md:grid-cols-2">
            {items.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => router.push(`/app/progress?project=${p.id}`)}
                className="rounded-2xl border bg-muted/15 p-4 text-left transition hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Contact: High Level
                      {p.dueDate ? ` · due ${new Date(p.dueDate).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <Badge variant="secondary">{p.status.replaceAll('_', ' ')}</Badge>
                </div>
                {p.description ? (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>
                ) : null}
                <p className="mt-3 text-[11px] text-muted-foreground">
                  {p._count?.deliverables ?? 0} deliverables · Open progress →
                </p>
              </button>
            ))}
            {!items.length ? (
              <p className="col-span-full py-10 text-center text-sm text-muted-foreground">
                No projects shared yet.
              </p>
            ) : null}
          </div>
        </MetricCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Delivery"
        title="Projects"
        description={
          canManage
            ? 'Projects per client — assign people, create tasks, collect deliverables.'
            : 'Projects assigned to you — open one to see tasks and deliverables.'
        }
        actions={
          canManage ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              New project
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatsCard label="Projects" value={items.length} />
        <StatsCard label="Active" value={active} delay={0.04} />
        <StatsCard
          label="Open tasks"
          value={items.reduce((sum, p) => sum + (p._count?.tasks ?? 0), 0)}
          delay={0.08}
        />
      </div>

      <ResourceTable
        columns={columns}
        data={items}
        loading={projects.isLoading}
        searchKey="name"
        searchPlaceholder="Search projects…"
        getRowId={(r) => r.id}
        onRowClick={(r) => router.push(`/app/projects/${r.id}`)}
        emptyTitle="No projects yet"
        emptyDescription={
          canManage
            ? 'Create a project on a client, assign employees, then add tasks.'
            : 'When the company owner assigns you to a project, it will show up here.'
        }
        enableSelection={false}
      />

      <Dialog open={open && canManage} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Brand system refresh"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Client</Label>
              <NativeSelect
                value={form.clientId}
                onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value }))}
              >
                <option value="">Select client</option>
                {(clients.data?.items ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <NativeSelect
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Due date</Label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!form.name || !form.clientId || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
