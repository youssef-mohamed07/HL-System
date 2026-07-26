'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Textarea,
  cn,
} from '@hl/ui';
import { ClipboardList, FilePlus2, FolderKanban, Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { isClientRole, resolveExperienceRole } from '@/lib/agency-experience';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { ResourceTable } from '@/components/os/data-table';
import { StatsCard } from '@/components/os/stats-card';
import { BriefFieldForm, type BriefFieldDef } from '@/components/briefs/brief-field-form';

type BriefTemplate = {
  id: string;
  serviceKey: string;
  name: string;
  schemaJson?: { fields?: BriefFieldDef[] } | BriefFieldDef[] | Record<string, unknown>;
  taskBlueprint?: Array<{ name: string; kind?: string }>;
};

type Brief = {
  id: string;
  title: string;
  status: string;
  serviceKey: string;
  payload?: Record<string, unknown>;
  reviewNote?: string | null;
  createdAt?: string;
  client?: { id: string; name: string };
  project?: { id: string; name: string } | null;
  template?: BriefTemplate | null;
  assignee?: { id: string; firstName: string; lastName: string } | null;
  tasks?: Array<{
    id: string;
    name: string;
    status: string;
    assignee?: { firstName: string; lastName: string } | null;
  }>;
};

type StatusFilter = 'ALL' | 'DRAFT' | 'SUBMITTED' | 'IN_REVIEW' | 'ACCEPTED' | 'REJECTED';

function fieldsFromTemplate(template?: BriefTemplate | null): BriefFieldDef[] {
  if (!template?.schemaJson) return [];
  const schema = template.schemaJson as { fields?: BriefFieldDef[] } | BriefFieldDef[];
  if (Array.isArray(schema)) return schema;
  return Array.isArray(schema.fields) ? schema.fields : [];
}

const STATUS_VARIANT: Record<
  string,
  'secondary' | 'default' | 'warning' | 'success' | 'destructive'
> = {
  DRAFT: 'secondary',
  SUBMITTED: 'warning',
  IN_REVIEW: 'default',
  ACCEPTED: 'success',
  REJECTED: 'destructive',
};

export default function BriefsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canWrite = useAuthStore((s) => s.can('brief:write'));
  const canApprove = useAuthStore((s) => s.can('brief:approve'));
  const canReadTeams = useAuthStore((s) => s.can('team:read'));
  const role = resolveExperienceRole(user);
  const client = isClientRole(role);
  const qc = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [clientId, setClientId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [payload, setPayload] = useState<Record<string, unknown>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [acceptTeamId, setAcceptTeamId] = useState('');
  const [acceptAssigneeId, setAcceptAssigneeId] = useState('');
  const [rejectNote, setRejectNote] = useState('');

  const templates = useQuery({
    queryKey: ['brief-templates', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<BriefTemplate[]>('/briefs/templates', { accessToken: accessToken! }),
  });

  const briefs = useQuery({
    queryKey: ['briefs', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Brief[]>('/briefs', { accessToken: accessToken! }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-mini', accessToken],
    enabled: Boolean(accessToken) && canWrite && !client && createOpen,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const teams = useQuery({
    queryKey: ['brief-teams', accessToken],
    enabled: Boolean(accessToken) && canReadTeams && acceptOpen,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/teams?limit=50', {
        accessToken: accessToken!,
      }),
  });

  const users = useQuery({
    queryKey: ['brief-users', accessToken],
    enabled: Boolean(accessToken) && canApprove && acceptOpen,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; firstName: string; lastName: string }>>('/users?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const selectedTemplate = useMemo(
    () => (templates.data ?? []).find((t) => t.id === templateId) ?? null,
    [templates.data, templateId],
  );

  useEffect(() => {
    if (!templateId && (templates.data?.length ?? 0) > 0) {
      setTemplateId(templates.data![0]!.id);
    }
  }, [templates.data, templateId]);

  useEffect(() => {
    setPayload({});
  }, [templateId]);

  const detail = useQuery({
    queryKey: ['brief', selectedId, accessToken],
    enabled: Boolean(accessToken && selectedId),
    queryFn: () => apiFetch<Brief>(`/briefs/${selectedId}`, { accessToken: accessToken! }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['briefs'] });
    qc.invalidateQueries({ queryKey: ['brief'] });
  };

  const create = useMutation({
    mutationFn: () =>
      apiFetch<Brief>('/briefs', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          title: title.trim(),
          clientId,
          serviceKey: selectedTemplate?.serviceKey ?? 'social_media',
          templateId: templateId || undefined,
          payload,
        }),
      }),
    onSuccess: (created) => {
      setCreateOpen(false);
      setTitle('');
      setPayload({});
      invalidate();
      if (created?.id) setSelectedId(created.id);
    },
  });

  const submit = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/briefs/${id}/submit`, { method: 'POST', accessToken: accessToken! }),
    onSuccess: invalidate,
  });

  const startReview = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/briefs/${id}/review`, { method: 'POST', accessToken: accessToken! }),
    onSuccess: invalidate,
  });

  const reject = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/briefs/${id}/reject`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ reviewNote: rejectNote || undefined }),
      }),
    onSuccess: () => {
      setRejectNote('');
      invalidate();
    },
  });

  const accept = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/briefs/${id}/accept`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          spawnTasks: true,
          teamId: acceptTeamId || undefined,
          assigneeId: acceptAssigneeId || undefined,
        }),
      }),
    onSuccess: () => {
      setAcceptOpen(false);
      setAcceptTeamId('');
      setAcceptAssigneeId('');
      invalidate();
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const items = briefs.data ?? [];
  const counts = useMemo(() => {
    return {
      total: items.length,
      draft: items.filter((b) => b.status === 'DRAFT').length,
      submitted: items.filter((b) => b.status === 'SUBMITTED').length,
      review: items.filter((b) => b.status === 'IN_REVIEW').length,
      accepted: items.filter((b) => b.status === 'ACCEPTED').length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return items;
    return items.filter((b) => b.status === statusFilter);
  }, [items, statusFilter]);

  const columns = useMemo<ColumnDef<Brief, unknown>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Brief',
        cell: ({ row }) => (
          <button
            type="button"
            className="min-w-[200px] space-y-1 text-left"
            onClick={() => setSelectedId(row.original.id)}
          >
            <p className="font-medium hover:underline">{row.original.title}</p>
            <p className="text-sm text-muted-foreground">
              {row.original.client?.name ?? 'Client'}
              {' · '}
              {(row.original.template?.name ?? row.original.serviceKey).replaceAll('_', ' ')}
            </p>
          </button>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ getValue }) => {
          const status = String(getValue());
          return (
            <Badge variant={STATUS_VARIANT[status] ?? 'secondary'}>
              {status.replaceAll('_', ' ')}
            </Badge>
          );
        },
      },
      {
        id: 'project',
        header: 'Project',
        cell: ({ row }) =>
          row.original.project ? (
            <Link
              href={`/app/projects/${row.original.project.id}`}
              className="inline-flex items-center gap-1.5 text-sm hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              <FolderKanban className="h-3.5 w-3.5 text-muted-foreground" />
              {row.original.project.name}
            </Link>
          ) : (
            <span className="text-sm text-muted-foreground">Not created yet</span>
          ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex flex-wrap justify-end gap-1.5">
            <Button size="sm" variant="outline" onClick={() => setSelectedId(row.original.id)}>
              Open
            </Button>
            {canWrite && ['DRAFT', 'REJECTED'].includes(row.original.status) ? (
              <Button size="sm" onClick={() => submit.mutate(row.original.id)}>
                Submit
              </Button>
            ) : null}
            {canApprove && ['SUBMITTED', 'IN_REVIEW'].includes(row.original.status) ? (
              <Button
                size="sm"
                onClick={() => {
                  setSelectedId(row.original.id);
                  setAcceptOpen(true);
                }}
              >
                Accept
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [canWrite, canApprove, submit],
  );

  const tabs: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: counts.total },
    { key: 'DRAFT', label: 'Drafts', count: counts.draft },
    { key: 'SUBMITTED', label: 'Submitted', count: counts.submitted },
    { key: 'IN_REVIEW', label: 'In review', count: counts.review },
    { key: 'ACCEPTED', label: 'Accepted', count: counts.accepted },
    {
      key: 'REJECTED',
      label: 'Rejected',
      count: items.filter((b) => b.status === 'REJECTED').length,
    },
  ];

  const createFields = fieldsFromTemplate(selectedTemplate);
  const detailFields = fieldsFromTemplate(detail.data?.template);
  const blueprintCount = selectedTemplate?.taskBlueprint?.length ?? 0;

  const openCreate = () => {
    setTitle('');
    setPayload({});
    setCreateOpen(true);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Delivery"
        title="Briefs"
        description="Intake the ask, review it, then spin up the project and tasks automatically."
        actions={
          canWrite ? (
            <Button onClick={openCreate}>
              <Plus className="mr-1.5 h-4 w-4" />
              New brief
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="Needs action"
          value={counts.submitted + counts.review}
          delta="Submitted or in review"
          icon={ClipboardList}
        />
        <StatsCard label="Drafts" value={counts.draft} delta="Still being written" delay={0.04} />
        <StatsCard
          label="Accepted"
          value={counts.accepted}
          delta="Projects spawned"
          icon={FolderKanban}
          delay={0.08}
        />
        <StatsCard label="Total briefs" value={counts.total} delay={0.12} />
      </div>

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
          loading={briefs.isLoading}
          searchKey="title"
          searchPlaceholder="Search briefs…"
          getRowId={(r) => r.id}
          enableSelection={false}
          emptyTitle="No briefs here"
          emptyDescription={
            canWrite
              ? 'Create a brief from a template, fill the intake fields, then submit for review.'
              : 'Nothing matches this filter.'
          }
          pageSize={8}
        />
      </div>

      <Sheet
        open={Boolean(selectedId)}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>{detail.data?.title ?? 'Brief'}</SheetTitle>
          </SheetHeader>
          {detail.data ? (
            <div className="mt-6 space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={STATUS_VARIANT[detail.data.status] ?? 'secondary'}>
                  {detail.data.status.replaceAll('_', ' ')}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  {detail.data.client?.name}
                  {' · '}
                  {detail.data.template?.name ?? detail.data.serviceKey.replaceAll('_', ' ')}
                </span>
              </div>

              {detail.data.reviewNote ? (
                <p className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                  Review note: {detail.data.reviewNote}
                </p>
              ) : null}

              {detail.data.project ? (
                <Link
                  href={`/app/projects/${detail.data.project.id}`}
                  className="inline-flex items-center gap-2 rounded-2xl border border-border/70 px-4 py-3 text-sm font-medium hover:bg-muted/40"
                >
                  <FolderKanban className="h-4 w-4 text-muted-foreground" />
                  Open project · {detail.data.project.name}
                </Link>
              ) : null}

              <div>
                <h4 className="mb-3 text-sm font-semibold">Intake answers</h4>
                <div className="space-y-2">
                  {detailFields.map((field) => (
                    <div key={field.key} className="rounded-2xl bg-muted/40 px-4 py-3">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        {field.label}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed">
                        {Array.isArray(detail.data!.payload?.[field.key])
                          ? (detail.data!.payload![field.key] as string[]).join(', ')
                          : String(detail.data!.payload?.[field.key] ?? '—')}
                      </p>
                    </div>
                  ))}
                  {!detailFields.length ? (
                    <p className="text-sm text-muted-foreground">
                      No structured fields on this brief.
                    </p>
                  ) : null}
                </div>
              </div>

              {(detail.data.tasks?.length ?? 0) > 0 ? (
                <div>
                  <h4 className="mb-3 text-sm font-semibold">Generated tasks</h4>
                  <div className="space-y-2">
                    {detail.data.tasks!.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 px-4 py-3 text-sm"
                      >
                        <span className="font-medium">{t.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {t.assignee
                            ? `${t.assignee.firstName} ${t.assignee.lastName}`
                            : 'Unassigned'}{' '}
                          · {t.status.replaceAll('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
                {canWrite && ['DRAFT', 'REJECTED'].includes(detail.data.status) ? (
                  <Button onClick={() => submit.mutate(detail.data!.id)}>Submit for review</Button>
                ) : null}
                {canApprove && detail.data.status === 'SUBMITTED' ? (
                  <Button variant="outline" onClick={() => startReview.mutate(detail.data!.id)}>
                    Start review
                  </Button>
                ) : null}
                {canApprove && ['SUBMITTED', 'IN_REVIEW'].includes(detail.data.status) ? (
                  <>
                    <Button onClick={() => setAcceptOpen(true)}>Accept + create project</Button>
                    <div className="w-full space-y-2 pt-2">
                      <Label>Reject note</Label>
                      <Textarea
                        value={rejectNote}
                        onChange={(e) => setRejectNote(e.target.value)}
                        rows={2}
                        placeholder="What’s missing or needs revision…"
                      />
                      <Button variant="destructive" onClick={() => reject.mutate(detail.data!.id)}>
                        Reject brief
                      </Button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="mt-8 text-sm text-muted-foreground">Loading brief…</p>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New brief</DialogTitle>
            <DialogDescription>
              Pick a template, answer the intake, then submit when ready.
              {blueprintCount ? ` Accepting later will create about ${blueprintCount} tasks.` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {!client ? (
                <div className="space-y-1.5">
                  <Label>Client</Label>
                  <NativeSelect value={clientId} onChange={(e) => setClientId(e.target.value)}>
                    <option value="">Select client</option>
                    {(clients.data?.items ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              ) : null}
              <div className="space-y-1.5">
                <Label>Template</Label>
                <NativeSelect value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                  {(templates.data ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q3 brand refresh brief"
              />
            </div>
            {selectedTemplate ? (
              <div className="rounded-2xl border border-border/60 bg-muted/25 px-4 py-3 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <FilePlus2 className="h-3.5 w-3.5" />
                  {selectedTemplate.name}
                </span>
                <span className="mt-1 block">
                  Service: {selectedTemplate.serviceKey.replaceAll('_', ' ')}
                  {blueprintCount ? ` · ${blueprintCount} tasks on accept` : ''}
                </span>
              </div>
            ) : null}
            <BriefFieldForm fields={createFields} values={payload} onChange={setPayload} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!title.trim() || (!client && !clientId) || !templateId || create.isPending}
              onClick={() => create.mutate()}
            >
              {create.isPending ? 'Creating…' : client ? 'Save draft' : 'Create brief'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={acceptOpen} onOpenChange={setAcceptOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Accept brief</DialogTitle>
            <DialogDescription>
              Creates the project, generates tasks from the template blueprint, and assigns the
              team.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {canReadTeams ? (
              <div className="space-y-1.5">
                <Label>Team</Label>
                <NativeSelect
                  value={acceptTeamId}
                  onChange={(e) => setAcceptTeamId(e.target.value)}
                >
                  <option value="">No team</option>
                  {(teams.data?.items ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label>Lead assignee</Label>
              <NativeSelect
                value={acceptAssigneeId}
                onChange={(e) => setAcceptAssigneeId(e.target.value)}
              >
                <option value="">Me / default</option>
                {(users.data?.items ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.firstName} {u.lastName}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAcceptOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!selectedId || accept.isPending}
              onClick={() => selectedId && accept.mutate(selectedId)}
            >
              Accept & generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
