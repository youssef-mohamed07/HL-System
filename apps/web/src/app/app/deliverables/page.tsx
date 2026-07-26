'use client';

import { useEffect, useMemo, useState } from 'react';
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
  cn,
} from '@hl/ui';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  MessageCircle,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { isClientRole, resolveExperienceRole } from '@/lib/agency-experience';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { ResourceTable } from '@/components/os/data-table';
import { MetricCard, StatsCard } from '@/components/os/stats-card';
import { ReviewPanel } from '@/components/delivery/review-panel';

type UserLite = { id: string; firstName?: string; lastName?: string };

type DeliverableRow = {
  id: string;
  name: string;
  status: string;
  kind?: string;
  description?: string | null;
  updatedAt?: string;
  project?: { id: string; name: string; client?: { id?: string; name: string } };
  assignee?: UserLite | null;
  task?: { id: string; name: string } | null;
};

type StatusFilter =
  'ALL' | 'NEEDS_REVIEW' | 'IN_PROGRESS' | 'CHANGES_REQUESTED' | 'APPROVED' | 'DRAFT';

const KINDS = ['DESIGN', 'IMAGE', 'COPY', 'VIDEO', 'DOCUMENT', 'CAROUSEL', 'OTHER'] as const;

function personName(u?: UserLite | null) {
  if (!u) return null;
  const name = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
  return name || null;
}

function initials(u?: UserLite | null) {
  if (!u) return '?';
  return `${u.firstName?.[0] ?? ''}${u.lastName?.[0] ?? ''}`.toUpperCase() || '?';
}

function statusTone(status: string) {
  switch (status) {
    case 'APPROVED':
    case 'PUBLISHED':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'SUBMITTED':
    case 'IN_REVIEW':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
    case 'CHANGES_REQUESTED':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
    case 'IN_PROGRESS':
      return 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300';
    case 'DRAFT':
      return 'border-border bg-muted text-muted-foreground';
    default:
      return 'border-border bg-muted/60 text-muted-foreground';
  }
}

function statusLabel(status: string) {
  return status.replaceAll('_', ' ');
}

function isNeedsReview(status: string) {
  return status === 'SUBMITTED' || status === 'IN_REVIEW';
}

function relativeUpdated(iso?: string) {
  if (!iso) return null;
  try {
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 48) return `${hours}h ago`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return null;
  }
}

const emptyForm = {
  name: '',
  projectId: '',
  kind: 'DESIGN',
  assigneeId: '',
  description: '',
};

export default function DeliverablesPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const can = useAuthStore((s) => s.can);
  const qc = useQueryClient();

  const [reviewId, setReviewId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [projectFilter, setProjectFilter] = useState('');

  const canSubmit = can('task:write');
  const canWrite = can('project:write');
  const canApprove = can('project:write');
  const client = isClientRole(resolveExperienceRole(user));

  useEffect(() => {
    if (client) router.replace('/app/progress');
  }, [client, router]);

  const deliverables = useQuery({
    queryKey: ['deliverables', accessToken],
    enabled: Boolean(accessToken) && !client,
    queryFn: () =>
      apiFetch<Paginated<DeliverableRow>>('/deliverables?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const projects = useQuery({
    queryKey: ['deliverable-projects', accessToken],
    enabled: Boolean(accessToken) && !client,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string; client?: { name: string } }>>(
        '/projects?limit=100',
        { accessToken: accessToken! },
      ),
  });

  const users = useQuery({
    queryKey: ['deliverable-users', accessToken],
    enabled: Boolean(accessToken) && createOpen && canWrite,
    queryFn: () => apiFetch<Paginated<UserLite>>('/users?limit=100', { accessToken: accessToken! }),
  });

  const create = useMutation({
    mutationFn: () =>
      apiFetch('/deliverables', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          projectId: form.projectId,
          name: form.name.trim(),
          kind: form.kind,
          assigneeId: form.assigneeId || undefined,
          description: form.description.trim() || undefined,
        }),
      }),
    onSuccess: (created: DeliverableRow) => {
      setCreateOpen(false);
      setForm(emptyForm);
      qc.invalidateQueries({ queryKey: ['deliverables'] });
      setReviewId(created.id);
    },
  });

  const items = deliverables.data?.items ?? [];

  const counts = useMemo(() => {
    return {
      total: items.length,
      needsReview: items.filter((d) => isNeedsReview(d.status)).length,
      inProgress: items.filter((d) => d.status === 'IN_PROGRESS').length,
      changes: items.filter((d) => d.status === 'CHANGES_REQUESTED').length,
      approved: items.filter((d) => d.status === 'APPROVED' || d.status === 'PUBLISHED').length,
      draft: items.filter((d) => d.status === 'DRAFT').length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((d) => {
      if (projectFilter && d.project?.id !== projectFilter) return false;
      switch (statusFilter) {
        case 'NEEDS_REVIEW':
          return isNeedsReview(d.status);
        case 'IN_PROGRESS':
          return d.status === 'IN_PROGRESS';
        case 'CHANGES_REQUESTED':
          return d.status === 'CHANGES_REQUESTED';
        case 'APPROVED':
          return d.status === 'APPROVED' || d.status === 'PUBLISHED';
        case 'DRAFT':
          return d.status === 'DRAFT';
        default:
          return true;
      }
    });
  }, [items, statusFilter, projectFilter]);

  const attention = useMemo(() => {
    return items
      .filter(
        (d) =>
          isNeedsReview(d.status) ||
          d.status === 'CHANGES_REQUESTED' ||
          (canSubmit && d.status === 'IN_PROGRESS'),
      )
      .slice(0, 5);
  }, [items, canSubmit]);

  const columns = useMemo<ColumnDef<DeliverableRow, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Deliverable',
        cell: ({ row }) => (
          <button
            type="button"
            className="min-w-[200px] text-left"
            onClick={() => setReviewId(row.original.id)}
          >
            <p className="font-medium hover:underline">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.project?.name ?? 'No project'}
              {row.original.project?.client?.name ? ` · ${row.original.project.client.name}` : ''}
            </p>
            {row.original.task ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                Task: {row.original.task.name}
              </p>
            ) : null}
          </button>
        ),
      },
      {
        id: 'kind',
        header: 'Type',
        cell: ({ row }) => (
          <Badge variant="outline" className="font-normal">
            {(row.original.kind ?? 'DESIGN').replaceAll('_', ' ')}
          </Badge>
        ),
      },
      {
        id: 'assignee',
        header: 'Owner',
        cell: ({ row }) => {
          const a = row.original.assignee;
          if (!a) {
            return <span className="text-xs text-muted-foreground">Unassigned</span>;
          }
          return (
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">
                {initials(a)}
              </span>
              <span className="text-sm">{personName(a)}</span>
            </div>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <div className="space-y-1">
            <Badge variant="outline" className={cn('font-medium', statusTone(row.original.status))}>
              {statusLabel(row.original.status)}
            </Badge>
            {relativeUpdated(row.original.updatedAt) ? (
              <p className="text-[11px] text-muted-foreground">
                Updated {relativeUpdated(row.original.updatedAt)}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const status = row.original.status;
          const primaryReview = isNeedsReview(status) || status === 'CHANGES_REQUESTED';
          return (
            <div className="flex flex-wrap justify-end gap-1.5">
              <Button
                size="sm"
                variant={primaryReview ? 'default' : 'outline'}
                onClick={() => setReviewId(row.original.id)}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {canApprove && primaryReview
                  ? 'Review'
                  : canSubmit && status !== 'APPROVED' && status !== 'SUBMITTED'
                    ? 'Open & upload'
                    : 'Open'}
              </Button>
              {canSubmit &&
              status !== 'SUBMITTED' &&
              status !== 'APPROVED' &&
              status !== 'IN_REVIEW' &&
              status !== 'PUBLISHED' ? (
                <Button size="sm" variant="ghost" onClick={() => setReviewId(row.original.id)}>
                  <Send className="h-3.5 w-3.5" />
                  Submit
                </Button>
              ) : null}
              {row.original.project?.id ? (
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/app/projects/${row.original.project.id}`}>
                    <FolderKanban className="h-3.5 w-3.5" />
                    Project
                  </Link>
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [canSubmit, canApprove],
  );

  const tabs: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: counts.total },
    { key: 'NEEDS_REVIEW', label: 'Needs review', count: counts.needsReview },
    { key: 'CHANGES_REQUESTED', label: 'Changes', count: counts.changes },
    { key: 'IN_PROGRESS', label: 'In progress', count: counts.inProgress },
    { key: 'DRAFT', label: 'Drafts', count: counts.draft },
    { key: 'APPROVED', label: 'Approved', count: counts.approved },
  ];

  if (client) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
        Opening your progress…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Delivery"
        title="Deliverables"
        description="See what’s waiting on review, who’s owning it, and open the live review thread in one click."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <NativeSelect value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)}>
              <option value="">All projects</option>
              {(projects.data?.items ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.client?.name ? ` · ${p.client.name}` : ''}
                </option>
              ))}
            </NativeSelect>
            {canWrite ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                New deliverable
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="Needs review"
          value={counts.needsReview}
          delta={counts.needsReview ? 'Waiting on you' : 'Inbox clear'}
          icon={Sparkles}
        />
        <StatsCard
          label="Changes requested"
          value={counts.changes}
          delta={counts.changes ? 'Back with creators' : 'None pending'}
          icon={AlertCircle}
          delay={0.04}
        />
        <StatsCard
          label="In progress"
          value={counts.inProgress}
          delta="Being produced"
          icon={ClipboardList}
          delay={0.08}
        />
        <StatsCard
          label="Approved"
          value={counts.approved}
          delta={`${counts.total} total`}
          icon={CheckCircle2}
          delay={0.12}
        />
      </div>

      {attention.length ? (
        <MetricCard title="Next up" delay={0.05}>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {attention.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setReviewId(d.id)}
                className="rounded-2xl border border-border/60 bg-muted/25 px-3 py-3 text-left transition hover:border-primary/40 hover:bg-muted/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-sm font-medium">{d.name}</p>
                  <Badge
                    variant="outline"
                    className={cn('shrink-0 text-[10px]', statusTone(d.status))}
                  >
                    {statusLabel(d.status)}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {d.project?.name ?? 'Project'}
                  {d.assignee ? ` · ${personName(d.assignee)}` : ' · Unassigned'}
                </p>
                <p className="mt-2 text-[11px] font-medium text-primary">
                  {canApprove && isNeedsReview(d.status)
                    ? 'Review now →'
                    : d.status === 'CHANGES_REQUESTED'
                      ? 'Fix & resubmit →'
                      : 'Open →'}
                </p>
              </button>
            ))}
          </div>
        </MetricCard>
      ) : null}

      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-medium transition',
                statusFilter === tab.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
              <span className="ml-1 opacity-70">{tab.count}</span>
            </button>
          ))}
        </div>

        <ResourceTable
          columns={columns}
          data={filtered}
          loading={deliverables.isLoading}
          searchKey="name"
          searchPlaceholder="Search deliverables…"
          getRowId={(r) => r.id}
          emptyTitle="No deliverables here"
          emptyDescription={
            canWrite
              ? 'Create a deliverable for a project, assign an owner, then open review when work is ready.'
              : 'Nothing matches this filter.'
          }
          enableSelection={false}
          pageSize={10}
        />
      </div>

      <ReviewPanel
        open={Boolean(reviewId)}
        onOpenChange={(open) => {
          if (!open) {
            setReviewId(null);
            qc.invalidateQueries({ queryKey: ['deliverables'] });
          }
        }}
        targetType="DELIVERABLE"
        targetId={reviewId}
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New deliverable</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Homepage hero concepts"
              />
            </div>
            <div className="space-y-1">
              <Label>Project</Label>
              <NativeSelect
                value={form.projectId}
                onChange={(e) => setForm((f) => ({ ...f, projectId: e.target.value }))}
              >
                <option value="">Select project</option>
                {(projects.data?.items ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.client?.name ? ` · ${p.client.name}` : ''}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Type</Label>
                <NativeSelect
                  value={form.kind}
                  onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Owner</Label>
                <NativeSelect
                  value={form.assigneeId}
                  onChange={(e) => setForm((f) => ({ ...f, assigneeId: e.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {(users.data?.items ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {personName(u)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Brief / notes</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="What should this deliverable include?"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!form.name.trim() || !form.projectId || create.isPending}
              onClick={() => create.mutate()}
            >
              {create.isPending ? 'Creating…' : 'Create & open'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
