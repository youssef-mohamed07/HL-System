'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  Textarea,
  cn,
} from '@hl/ui';
import {
  AlertTriangle,
  Clock3,
  FolderKanban,
  History,
  LifeBuoy,
  Plus,
  UserRound,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { isClientRole, resolveExperienceRole } from '@/lib/agency-experience';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { StatsCard } from '@/components/os/stats-card';

type Ticket = {
  id: string;
  subject: string;
  description?: string | null;
  status: string;
  priority: string;
  category?: string | null;
  slaDueAt?: string | null;
  escalatedAt?: string | null;
  client?: { id: string; name: string };
  assignee?: { id: string; firstName?: string; lastName?: string } | null;
  project?: { id: string; name: string } | null;
  task?: { id: string; name: string; status: string } | null;
  events?: Array<{
    id: string;
    action: string;
    fromStatus?: string | null;
    toStatus?: string | null;
    note?: string | null;
    createdAt: string;
    actor?: { firstName?: string; lastName?: string } | null;
  }>;
};

type Meta = {
  categories: Array<{ key: string; label: string }>;
  priorities: Array<{ key: string; label: string }>;
  statuses: Array<{ key: string; label: string }>;
  slaHours: Record<string, number>;
};

function isOverdue(t: Ticket) {
  if (!t.slaDueAt) return false;
  if (['RESOLVED', 'CLOSED'].includes(t.status)) return false;
  return new Date(t.slaDueAt).getTime() < Date.now();
}

function statusLabel(meta: Meta | undefined, status: string) {
  return meta?.statuses.find((s) => s.key === status)?.label ?? status.replaceAll('_', ' ');
}

function categoryLabel(meta: Meta | undefined, category?: string | null) {
  if (!category) return 'General';
  return meta?.categories.find((c) => c.key === category)?.label ?? category.replaceAll('_', ' ');
}

function personName(u?: { firstName?: string; lastName?: string } | null) {
  if (!u) return null;
  return `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || null;
}

function slaCopy(t: Ticket) {
  if (!t.slaDueAt || ['RESOLVED', 'CLOSED'].includes(t.status)) return null;
  const due = new Date(t.slaDueAt).getTime();
  const diffMs = due - Date.now();
  const hours = Math.round(Math.abs(diffMs) / 3600000);
  if (diffMs < 0) return `${hours}h overdue`;
  if (hours < 1) return 'Due under 1h';
  return `${hours}h left`;
}

function statusTone(status: string) {
  switch (status) {
    case 'RESOLVED':
    case 'CLOSED':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'IN_PROGRESS':
    case 'ASSIGNED':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
    case 'WAITING_ON_CLIENT':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
    case 'OPEN':
      return 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300';
    default:
      return 'border-border bg-muted/60 text-muted-foreground';
  }
}

function priorityTone(priority: string) {
  switch (priority) {
    case 'CRITICAL':
    case 'URGENT':
      return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
    case 'HIGH':
      return 'border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300';
    case 'LOW':
      return 'border-border bg-muted text-muted-foreground';
    default:
      return 'border-border bg-muted/50 text-foreground';
  }
}

export default function SupportPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canWrite = useAuthStore((s) => s.can('ticket:write'));
  const canAssign = useAuthStore((s) => s.can('ticket:assign'));
  const clientView = isClientRole(resolveExperienceRole(user));
  const qc = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [priority, setPriority] = useState('MEDIUM');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [assigneeId, setAssigneeId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [nextStatus, setNextStatus] = useState('');

  const meta = useQuery({
    queryKey: ['tickets-meta', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Meta>('/tickets/meta', { accessToken: accessToken! }),
  });

  const tickets = useQuery({
    queryKey: ['tickets', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Ticket[]>('/tickets', { accessToken: accessToken! }),
  });

  const detail = useQuery({
    queryKey: ['ticket', selectedId, accessToken],
    enabled: Boolean(accessToken && selectedId),
    queryFn: () => apiFetch<Ticket>(`/tickets/${selectedId}`, { accessToken: accessToken! }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-mini', accessToken],
    enabled: Boolean(accessToken) && canWrite && !clientView && createOpen,
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string }> }>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const users = useQuery({
    queryKey: ['users-mini', accessToken],
    enabled: Boolean(accessToken && canAssign && selectedId),
    queryFn: () =>
      apiFetch<Paginated<{ id: string; firstName?: string; lastName?: string; email?: string }>>(
        '/users?limit=100',
        { accessToken: accessToken! },
      ),
  });

  const projects = useQuery({
    queryKey: ['projects-mini-tickets', accessToken],
    enabled: Boolean(accessToken && canWrite && !clientView && selectedId),
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/projects?limit=50', {
        accessToken: accessToken!,
      }),
  });

  const allTickets = tickets.data ?? [];

  const list = useMemo(() => {
    return allTickets.filter((t) => {
      if (filterStatus && t.status !== filterStatus) return false;
      if (filterCategory && t.category !== filterCategory) return false;
      if (overdueOnly && !isOverdue(t)) return false;
      return true;
    });
  }, [allTickets, filterStatus, filterCategory, overdueOnly]);

  useEffect(() => {
    if (!selectedId && list.length) setSelectedId(list[0]!.id);
  }, [list, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    if (!list.some((t) => t.id === selectedId)) {
      setSelectedId(list[0]?.id ?? null);
    }
  }, [list, selectedId]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['tickets'] });
    void qc.invalidateQueries({ queryKey: ['ticket', selectedId] });
  };

  const create = useMutation({
    mutationFn: () =>
      apiFetch<Ticket>('/tickets', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          ...(clientView ? {} : { clientId }),
          subject,
          description,
          category,
          priority,
        }),
      }),
    onSuccess: (ticket) => {
      setSubject('');
      setDescription('');
      setClientId('');
      setCategory('GENERAL');
      setPriority('MEDIUM');
      setCreateOpen(false);
      setSelectedId(ticket.id);
      invalidate();
    },
  });

  const assign = useMutation({
    mutationFn: () =>
      apiFetch(`/tickets/${selectedId}/assign`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ assigneeId }),
      }),
    onSuccess: () => {
      setAssigneeId('');
      invalidate();
    },
  });

  const escalate = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/tickets/${id}/escalate`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ note: 'Manual escalation' }),
      }),
    onSuccess: invalidate,
  });

  const escalateOverdue = useMutation({
    mutationFn: () =>
      apiFetch('/tickets/ops/escalate-overdue', { method: 'POST', accessToken: accessToken! }),
    onSuccess: invalidate,
  });

  const convert = useMutation({
    mutationFn: () =>
      apiFetch(`/tickets/${selectedId}/convert-task`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ projectId }),
      }),
    onSuccess: () => {
      setProjectId('');
      invalidate();
    },
  });

  const setStatus = useMutation({
    mutationFn: (status: string) =>
      apiFetch(`/tickets/${selectedId}/status`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      setNextStatus('');
      invalidate();
    },
  });

  const selected = detail.data;
  const openCount = useMemo(
    () => allTickets.filter((t) => !['RESOLVED', 'CLOSED'].includes(t.status)).length,
    [allTickets],
  );
  const overdueCount = useMemo(() => allTickets.filter(isOverdue).length, [allTickets]);
  const criticalCount = useMemo(
    () =>
      allTickets.filter(
        (t) =>
          ['CRITICAL', 'URGENT'].includes(t.priority) && !['RESOLVED', 'CLOSED'].includes(t.status),
      ).length,
    [allTickets],
  );
  const waitingCount = useMemo(
    () => allTickets.filter((t) => t.status === 'WAITING_ON_CLIENT').length,
    [allTickets],
  );

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of allTickets) map[t.status] = (map[t.status] ?? 0) + 1;
    return map;
  }, [allTickets]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Operations"
        title="Help Desk"
        description="Track client requests, hit SLAs, escalate what’s late, and convert work into tasks."
        actions={
          <div className="flex flex-wrap gap-2">
            {canAssign ? (
              <Button
                size="sm"
                variant="outline"
                disabled={escalateOverdue.isPending || overdueCount === 0}
                onClick={() => escalateOverdue.mutate()}
              >
                Escalate overdue
              </Button>
            ) : null}
            {canWrite ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                New ticket
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="Open queue"
          value={openCount}
          delta={`${list.length} total in view`}
          icon={LifeBuoy}
        />
        <StatsCard
          label="Overdue SLA"
          value={overdueCount}
          delta={overdueCount ? 'Needs escalation' : 'All within SLA'}
          icon={AlertTriangle}
          delay={0.04}
          className={overdueCount ? 'border-rose-500/30' : undefined}
        />
        <StatsCard label="Critical / urgent" value={criticalCount} delay={0.08} />
        <StatsCard label="Waiting on client" value={waitingCount} icon={Clock3} delay={0.12} />
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilterStatus('')}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-medium transition',
              !filterStatus
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            All statuses
            <span className="ml-1 opacity-70">{allTickets.length}</span>
          </button>
          {(meta.data?.statuses ?? []).map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setFilterStatus(s.key)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition',
                filterStatus === s.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground',
              )}
            >
              {s.label}
              <span className="ml-1 opacity-70">{statusCounts[s.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterCategory('')}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition',
              !filterCategory
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border/70 text-muted-foreground hover:text-foreground',
            )}
          >
            All categories
          </button>
          {(meta.data?.categories ?? []).map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilterCategory(c.key)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition',
                filterCategory === c.key
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border/70 text-muted-foreground hover:text-foreground',
              )}
            >
              {c.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOverdueOnly((v) => !v)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition',
              overdueOnly
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-700'
                : 'border-border/70 text-muted-foreground hover:text-foreground',
            )}
          >
            Overdue only
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="space-y-3">
          {list.length === 0 ? (
            <div className="rounded-[22px] border border-dashed border-border/80 px-6 py-14 text-center">
              <p className="text-sm text-muted-foreground">No tickets match these filters.</p>
              {canWrite ? (
                <Button className="mt-4" size="sm" onClick={() => setCreateOpen(true)}>
                  Create the first ticket
                </Button>
              ) : null}
            </div>
          ) : (
            list.map((t) => {
              const active = selectedId === t.id;
              const overdue = isOverdue(t);
              const sla = slaCopy(t);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={cn(
                    'flex w-full items-start gap-4 rounded-[22px] border px-5 py-4 text-left transition',
                    active
                      ? 'border-primary/40 bg-primary/5 shadow-sm'
                      : 'border-border/70 bg-card/60 hover:border-primary/25 hover:bg-muted/30',
                    overdue && !active ? 'border-rose-300/70 bg-rose-500/[0.03]' : null,
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 rounded-2xl p-2.5',
                      overdue ? 'bg-rose-500/10 text-rose-700' : 'bg-sky-500/10 text-sky-700',
                    )}
                  >
                    {overdue ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : (
                      <LifeBuoy className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold">{t.subject}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {t.client?.name ?? 'Client'}
                          {' · '}
                          {categoryLabel(meta.data, t.category)}
                          {t.assignee ? ` · ${personName(t.assignee)}` : ' · Unassigned'}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <Badge
                          variant="outline"
                          className={cn('font-medium', statusTone(t.status))}
                        >
                          {statusLabel(meta.data, t.status)}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn('font-medium', priorityTone(t.priority))}
                        >
                          {t.priority}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {sla ? (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5',
                            overdue ? 'bg-rose-500/10 font-medium text-rose-700' : 'bg-muted',
                          )}
                        >
                          <Clock3 className="h-3 w-3" />
                          {sla}
                        </span>
                      ) : null}
                      {t.escalatedAt ? (
                        <span className="rounded-full bg-amber-500/10 px-2 py-0.5 font-medium text-amber-700">
                          Escalated
                        </span>
                      ) : null}
                      {t.task ? (
                        <span className="rounded-full bg-muted px-2 py-0.5">Linked task</span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </section>

        <aside className="h-fit space-y-5 rounded-[22px] border border-border/70 bg-card/70 p-5 xl:sticky xl:top-24">
          {!selected ? (
            <div className="py-12 text-center">
              <LifeBuoy className="mx-auto h-8 w-8 text-muted-foreground/50" />
              <p className="mt-3 text-sm text-muted-foreground">
                Select a ticket to manage status, assignee, and SLA.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className={cn(statusTone(selected.status))}>
                    {statusLabel(meta.data, selected.status)}
                  </Badge>
                  <Badge variant="outline" className={cn(priorityTone(selected.priority))}>
                    {selected.priority}
                  </Badge>
                  <Badge variant="secondary">{categoryLabel(meta.data, selected.category)}</Badge>
                </div>
                <h3 className="text-xl font-semibold leading-snug">{selected.subject}</h3>
                <p className="text-sm text-muted-foreground">
                  {selected.client?.name}
                  {selected.assignee ? ` · ${personName(selected.assignee)}` : ' · Unassigned'}
                </p>
                {selected.description ? (
                  <p className="rounded-2xl bg-muted/40 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                    {selected.description}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1',
                      isOverdue(selected) && 'font-medium text-rose-700',
                    )}
                  >
                    <Clock3 className="h-3.5 w-3.5" />
                    SLA {selected.slaDueAt ? new Date(selected.slaDueAt).toLocaleString() : '—'}
                    {isOverdue(selected) ? ' · Overdue' : ''}
                  </span>
                  {selected.escalatedAt ? (
                    <span className="font-medium text-amber-700">Escalated</span>
                  ) : null}
                </div>
                {selected.project?.id ? (
                  <Link
                    href={`/app/projects/${selected.project.id}`}
                    className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                  >
                    <FolderKanban className="h-3.5 w-3.5" />
                    {selected.project.name}
                  </Link>
                ) : null}
                {selected.task ? (
                  <p className="text-sm text-muted-foreground">
                    Linked task: {selected.task.name} ({selected.task.status})
                  </p>
                ) : null}
              </div>

              {canWrite ? (
                <div className="space-y-3 rounded-2xl border border-border/60 p-4">
                  <p className="text-sm font-semibold">Workflow</p>
                  <div className="flex flex-wrap gap-2">
                    <NativeSelect
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="h-9 min-w-[160px]"
                    >
                      <option value="">Move status…</option>
                      {(meta.data?.statuses ?? []).map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </NativeSelect>
                    <Button
                      size="sm"
                      disabled={!nextStatus || setStatus.isPending}
                      onClick={() => setStatus.mutate(nextStatus)}
                    >
                      Update status
                    </Button>
                    {canAssign ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={escalate.isPending}
                        onClick={() => escalate.mutate(selected.id)}
                      >
                        Escalate
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {canAssign ? (
                <div className="space-y-3 rounded-2xl border border-border/60 p-4">
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <UserRound className="h-3.5 w-3.5 text-muted-foreground" />
                    Assignment
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <NativeSelect
                      value={assigneeId}
                      onChange={(e) => setAssigneeId(e.target.value)}
                      className="h-9 min-w-[180px]"
                    >
                      <option value="">Choose assignee</option>
                      {(users.data?.items ?? []).map((u) => (
                        <option key={u.id} value={u.id}>
                          {`${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email}
                        </option>
                      ))}
                    </NativeSelect>
                    <Button
                      size="sm"
                      disabled={!assigneeId || assign.isPending}
                      onClick={() => assign.mutate()}
                    >
                      Assign
                    </Button>
                  </div>
                </div>
              ) : null}

              {canWrite && !clientView ? (
                <div className="space-y-3 rounded-2xl border border-border/60 p-4">
                  <p className="text-sm font-semibold">Convert to task</p>
                  <div className="flex flex-wrap gap-2">
                    <NativeSelect
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                      className="h-9 min-w-[180px]"
                    >
                      <option value="">Project</option>
                      {(projects.data?.items ?? []).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </NativeSelect>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!projectId || convert.isPending || Boolean(selected.task)}
                      onClick={() => convert.mutate()}
                    >
                      {selected.task ? 'Already linked' : 'Convert → Task'}
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="space-y-3">
                <h4 className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <History className="h-3.5 w-3.5 text-muted-foreground" />
                  History
                </h4>
                {(selected.events ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No events yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {(selected.events ?? []).map((ev) => (
                      <li key={ev.id} className="rounded-2xl border border-border/60 px-4 py-3">
                        <p className="text-sm font-medium">
                          {ev.action.replaceAll('_', ' ')}
                          {ev.toStatus ? ` → ${statusLabel(meta.data, ev.toStatus)}` : ''}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {[ev.actor?.firstName, ev.actor?.lastName].filter(Boolean).join(' ') ||
                            'System'}
                          {' · '}
                          {new Date(ev.createdAt).toLocaleString()}
                        </p>
                        {ev.note ? (
                          <p className="mt-2 text-sm text-foreground/90">{ev.note}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </aside>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New ticket</DialogTitle>
            <DialogDescription>
              Open a support request with category, priority, and SLA.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {!clientView ? (
              <div className="space-y-2">
                <Label>Client</Label>
                <NativeSelect
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="h-10 w-full"
                >
                  <option value="">Select client</option>
                  {(clients.data?.items ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}
            <div className="space-y-2">
              <Label>Subject</Label>
              <Input
                placeholder="What’s the issue?"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Category</Label>
                <NativeSelect
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 w-full"
                >
                  {(meta.data?.categories ?? []).map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-2">
                <Label>Priority</Label>
                <NativeSelect
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="h-10 w-full"
                >
                  {(meta.data?.priorities ?? []).map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                rows={4}
                placeholder="Context, links, what “done” looks like…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={(!clientView && !clientId) || !subject.trim() || create.isPending}
              onClick={() => create.mutate()}
            >
              Create ticket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
