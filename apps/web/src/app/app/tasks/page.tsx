'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Badge,
  Button,
  Input,
  NativeSelect,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@hl/ui';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { isStaffRole, resolveExperienceRole } from '@/lib/agency-experience';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { ResourceTable } from '@/components/os/data-table';
import { StatsCard } from '@/components/os/stats-card';
import { TaskKanban } from '@/components/tasks/task-kanban';
import { TaskCalendar } from '@/components/tasks/task-calendar';
import { TaskTimeline } from '@/components/tasks/task-timeline';
import { STATUS_LABEL, type TaskRow } from '@/components/tasks/task-types';

type ViewMode = 'kanban' | 'list' | 'calendar' | 'timeline';

export default function TasksPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canAssign = useAuthStore((s) => s.can('task:assign'));
  const canWrite = useAuthStore((s) => s.can('task:write'));
  const role = resolveExperienceRole(user);
  const staff = isStaffRole(role);
  const qc = useQueryClient();

  const [scope, setScope] = useState<'all' | 'mine'>(staff ? 'mine' : 'all');
  const [view, setView] = useState<ViewMode>('kanban');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [checklistTitle, setChecklistTitle] = useState('');
  const [timeMinutes, setTimeMinutes] = useState('30');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [dependsOnId, setDependsOnId] = useState('');
  const [bulkAssigneeId, setBulkAssigneeId] = useState('');
  const [bulkProjectId, setBulkProjectId] = useState('');

  useEffect(() => {
    if (staff) setScope('mine');
  }, [staff]);

  const tasks = useQuery({
    queryKey: ['tasks', scope, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<TaskRow>>(
        scope === 'mine' ? '/tasks/mine?limit=200' : '/tasks?limit=200',
        { accessToken: accessToken! },
      ),
  });

  const detail = useQuery({
    queryKey: ['task', selectedId, accessToken],
    enabled: Boolean(accessToken && selectedId),
    queryFn: () => apiFetch<TaskRow>(`/tasks/${selectedId}`, { accessToken: accessToken! }),
  });

  const users = useQuery({
    queryKey: ['task-users', accessToken],
    enabled: Boolean(accessToken) && (canAssign || canWrite),
    queryFn: () =>
      apiFetch<Paginated<{ id: string; firstName: string; lastName: string }>>('/users?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const projects = useQuery({
    queryKey: ['task-projects', accessToken],
    enabled: Boolean(accessToken) && canAssign,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/projects?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['tasks'] });
    qc.invalidateQueries({ queryKey: ['task'] });
  };

  const patchStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/tasks/${id}`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ status }),
      }),
    onSuccess: invalidate,
  });

  const bulkReassign = useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch('/tasks/bulk/reassign', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ ids, assigneeId: bulkAssigneeId || null }),
      }),
    onSuccess: () => {
      setSelectedIds([]);
      invalidate();
    },
  });

  const bulkMove = useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch('/tasks/bulk/move', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ ids, projectId: bulkProjectId }),
      }),
    onSuccess: () => {
      setSelectedIds([]);
      invalidate();
    },
  });

  const bulkDuplicate = useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch('/tasks/bulk/duplicate', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ ids }),
      }),
    onSuccess: () => {
      setSelectedIds([]);
      invalidate();
    },
  });

  const bulkArchive = useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch('/tasks/bulk/archive', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ ids, archived: true }),
      }),
    onSuccess: () => {
      setSelectedIds([]);
      invalidate();
    },
  });

  const addChecklist = useMutation({
    mutationFn: () =>
      apiFetch(`/tasks/${selectedId}/checklist`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ title: checklistTitle }),
      }),
    onSuccess: () => {
      setChecklistTitle('');
      invalidate();
    },
  });

  const toggleChecklist = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      apiFetch(`/tasks/checklist/${id}/toggle`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ done }),
      }),
    onSuccess: invalidate,
  });

  const addTime = useMutation({
    mutationFn: () =>
      apiFetch(`/tasks/${selectedId}/time-entries`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ minutes: Number(timeMinutes) || 30 }),
      }),
    onSuccess: invalidate,
  });

  const addAttachment = useMutation({
    mutationFn: () =>
      apiFetch(`/tasks/${selectedId}/attachments`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ fileName: attachmentName, fileUrl: attachmentUrl || undefined }),
      }),
    onSuccess: () => {
      setAttachmentName('');
      setAttachmentUrl('');
      invalidate();
    },
  });

  const addDependency = useMutation({
    mutationFn: () =>
      apiFetch(`/tasks/${selectedId}/dependencies`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ dependsOnTaskId: dependsOnId }),
      }),
    onSuccess: () => {
      setDependsOnId('');
      invalidate();
    },
  });

  const watchMe = useMutation({
    mutationFn: () =>
      apiFetch(`/tasks/${selectedId}/watchers`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ userId: user!.id, kind: 'WATCHER' }),
      }),
    onSuccess: invalidate,
  });

  const followMe = useMutation({
    mutationFn: () =>
      apiFetch(`/tasks/${selectedId}/watchers`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ userId: user!.id, kind: 'FOLLOWER' }),
      }),
    onSuccess: invalidate,
  });

  const patchTask = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiFetch(`/tasks/${selectedId}`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify(body),
      }),
    onSuccess: invalidate,
  });

  const items = tasks.data?.items ?? [];

  const columns = useMemo<ColumnDef<TaskRow, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Task',
        cell: ({ row }) => (
          <button
            type="button"
            className="text-left"
            onClick={() => setSelectedId(row.original.id)}
          >
            <p className="font-medium hover:underline">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.project?.name ?? '—'}
              {row.original.project?.client?.name ? ` · ${row.original.project.client.name}` : ''}
            </p>
          </button>
        ),
      },
      {
        id: 'assignee',
        header: 'Assignee',
        cell: ({ row }) => {
          const a = row.original.assignee;
          return a ? `${a.firstName ?? ''} ${a.lastName ?? ''}`.trim() || '—' : 'Unassigned';
        },
      },
      {
        accessorKey: 'priority',
        header: 'Priority',
        cell: ({ getValue }) => <Badge variant="outline">{String(getValue())}</Badge>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ getValue }) => (
          <Badge variant="secondary">
            {STATUS_LABEL[String(getValue())] ?? String(getValue())}
          </Badge>
        ),
      },
      {
        id: 'hours',
        header: 'Hours',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.actualHours ?? 0}/{row.original.estimatedHours ?? '—'}h
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Advanced task engine"
        title={staff ? 'My tasks' : 'Tasks'}
        description="Dependencies, checklists, time tracking, watchers, and multi-view boards."
        actions={
          <div className="flex flex-wrap gap-2">
            {!staff ? (
              <NativeSelect
                className="w-[140px]"
                value={scope}
                onChange={(e) => setScope(e.target.value as 'all' | 'mine')}
              >
                <option value="all">All tasks</option>
                <option value="mine">My tasks</option>
              </NativeSelect>
            ) : null}
            <Tabs value={view} onValueChange={(v) => setView(v as ViewMode)}>
              <TabsList>
                <TabsTrigger value="kanban">Kanban</TabsTrigger>
                <TabsTrigger value="list">List</TabsTrigger>
                <TabsTrigger value="calendar">Calendar</TabsTrigger>
                <TabsTrigger value="timeline">Timeline</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <StatsCard label="Open" value={items.filter((t) => t.status !== 'DONE').length} />
        <StatsCard
          label="In review"
          value={items.filter((t) => t.status === 'IN_REVIEW').length}
          delay={0.04}
        />
        <StatsCard
          label="Blocked"
          value={items.filter((t) => t.status === 'BLOCKED').length}
          delay={0.08}
        />
        <StatsCard
          label="Done"
          value={items.filter((t) => t.status === 'DONE').length}
          delay={0.12}
        />
      </div>

      {selectedIds.length > 0 && (canAssign || canWrite) ? (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border/70 p-3">
          <Badge variant="outline">{selectedIds.length} selected</Badge>
          {canAssign ? (
            <>
              <div>
                <p className="mb-1 text-xs text-muted-foreground">Assign / reassign</p>
                <NativeSelect
                  value={bulkAssigneeId}
                  onChange={(e) => setBulkAssigneeId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {(users.data?.items ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.firstName} {u.lastName}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <Button size="sm" onClick={() => bulkReassign.mutate(selectedIds)}>
                Reassign
              </Button>
              <div>
                <p className="mb-1 text-xs text-muted-foreground">Move to project</p>
                <NativeSelect
                  value={bulkProjectId}
                  onChange={(e) => setBulkProjectId(e.target.value)}
                >
                  <option value="">Project</option>
                  {(projects.data?.items ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={!bulkProjectId}
                onClick={() => bulkMove.mutate(selectedIds)}
              >
                Move
              </Button>
            </>
          ) : null}
          {canWrite ? (
            <>
              <Button size="sm" variant="outline" onClick={() => bulkDuplicate.mutate(selectedIds)}>
                Duplicate
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => bulkArchive.mutate(selectedIds)}
              >
                Archive
              </Button>
            </>
          ) : null}
        </div>
      ) : null}

      {view === 'kanban' ? (
        <TaskKanban
          tasks={items}
          onOpen={(t) => setSelectedId(t.id)}
          onStatusChange={(id, status) => patchStatus.mutate({ id, status })}
        />
      ) : null}
      {view === 'list' ? (
        <ResourceTable
          columns={columns}
          data={items}
          loading={tasks.isLoading}
          searchKey="name"
          searchPlaceholder="Search tasks…"
          getRowId={(r) => r.id}
          emptyTitle="No tasks yet"
          emptyDescription="Create tasks from a project or brief acceptance."
          enableSelection={canAssign || canWrite}
          onSelectionChange={setSelectedIds}
        />
      ) : null}
      {view === 'calendar' ? (
        <TaskCalendar tasks={items} onOpen={(t) => setSelectedId(t.id)} />
      ) : null}
      {view === 'timeline' ? (
        <TaskTimeline tasks={items} onOpen={(t) => setSelectedId(t.id)} />
      ) : null}

      <Sheet open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {detail.data ? (
            <div className="space-y-5">
              <SheetHeader>
                <SheetTitle>{detail.data.name}</SheetTitle>
                <p className="text-sm text-muted-foreground">
                  {detail.data.project?.name} ·{' '}
                  {STATUS_LABEL[detail.data.status] ?? detail.data.status}
                </p>
              </SheetHeader>

              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-muted/40 px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">Estimated</p>
                  <p className="font-medium">{detail.data.estimatedHours ?? '—'}h</p>
                </div>
                <div className="rounded-xl bg-muted/40 px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">Actual</p>
                  <p className="font-medium">{detail.data.actualHours ?? 0}h</p>
                </div>
              </div>

              {canWrite ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="mb-1 text-xs text-muted-foreground">Status</p>
                    <NativeSelect
                      value={detail.data.status}
                      onChange={(e) => patchTask.mutate({ status: e.target.value })}
                    >
                      {Object.entries(STATUS_LABEL).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div>
                    <p className="mb-1 text-xs text-muted-foreground">Est. hours</p>
                    <Input
                      type="number"
                      defaultValue={detail.data.estimatedHours ?? ''}
                      onBlur={(e) =>
                        patchTask.mutate({
                          estimatedHours: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="col-span-2">
                    <p className="mb-1 text-xs text-muted-foreground">Recurrence</p>
                    <NativeSelect
                      value={detail.data.recurrenceRule ?? ''}
                      onChange={(e) => patchTask.mutate({ recurrenceRule: e.target.value || null })}
                    >
                      <option value="">None</option>
                      <option value="DAILY">Daily</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="MONTHLY">Monthly</option>
                    </NativeSelect>
                  </div>
                </div>
              ) : null}

              <section className="space-y-2">
                <h4 className="text-sm font-semibold">Checklist</h4>
                {(detail.data.checklistItems ?? []).map((item) => (
                  <label key={item.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={(e) =>
                        toggleChecklist.mutate({ id: item.id, done: e.target.checked })
                      }
                    />
                    <span className={item.done ? 'line-through text-muted-foreground' : ''}>
                      {item.title}
                    </span>
                  </label>
                ))}
                {canWrite ? (
                  <div className="flex gap-2">
                    <Input
                      value={checklistTitle}
                      onChange={(e) => setChecklistTitle(e.target.value)}
                      placeholder="Checklist item"
                    />
                    <Button
                      size="sm"
                      disabled={!checklistTitle}
                      onClick={() => addChecklist.mutate()}
                    >
                      Add
                    </Button>
                  </div>
                ) : null}
              </section>

              <section className="space-y-2">
                <h4 className="text-sm font-semibold">Subtasks</h4>
                {(detail.data.subtasks ?? []).length ? (
                  detail.data.subtasks!.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="flex w-full justify-between rounded-lg border px-3 py-2 text-left text-sm"
                      onClick={() => setSelectedId(s.id)}
                    >
                      <span>{s.name}</span>
                      <Badge variant="outline">{s.status}</Badge>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">No subtasks</p>
                )}
              </section>

              <section className="space-y-2">
                <h4 className="text-sm font-semibold">Dependencies</h4>
                {(detail.data.dependenciesTo ?? []).map((d) => (
                  <p key={d.id} className="text-sm text-muted-foreground">
                    Depends on: {d.fromTask.name}
                  </p>
                ))}
                {canWrite ? (
                  <div className="flex gap-2">
                    <NativeSelect
                      value={dependsOnId}
                      onChange={(e) => setDependsOnId(e.target.value)}
                    >
                      <option value="">Depends on…</option>
                      {items
                        .filter((t) => t.id !== detail.data!.id)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                    </NativeSelect>
                    <Button
                      size="sm"
                      disabled={!dependsOnId}
                      onClick={() => addDependency.mutate()}
                    >
                      Link
                    </Button>
                  </div>
                ) : null}
              </section>

              <section className="space-y-2">
                <h4 className="text-sm font-semibold">Time tracking</h4>
                {(detail.data.timeEntries ?? []).slice(0, 5).map((e) => (
                  <p key={e.id} className="text-xs text-muted-foreground">
                    {e.minutes}m {e.note ? `· ${e.note}` : ''}
                  </p>
                ))}
                {canWrite ? (
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      value={timeMinutes}
                      onChange={(e) => setTimeMinutes(e.target.value)}
                      className="w-24"
                    />
                    <Button size="sm" onClick={() => addTime.mutate()}>
                      Log minutes
                    </Button>
                  </div>
                ) : null}
              </section>

              <section className="space-y-2">
                <h4 className="text-sm font-semibold">Watchers / followers</h4>
                <div className="flex flex-wrap gap-2">
                  {(detail.data.watchers ?? []).map((w) => (
                    <Badge key={w.id} variant="outline">
                      {w.kind}: {w.user.firstName} {w.user.lastName}
                    </Badge>
                  ))}
                </div>
                {canWrite && user ? (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => watchMe.mutate()}>
                      Watch
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => followMe.mutate()}>
                      Follow
                    </Button>
                  </div>
                ) : null}
              </section>

              <section className="space-y-2">
                <h4 className="text-sm font-semibold">Attachments</h4>
                {(detail.data.attachments ?? []).map((a) => (
                  <a
                    key={a.id}
                    href={a.fileUrl ?? '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-sm text-primary underline"
                  >
                    {a.fileName}
                  </a>
                ))}
                {canWrite ? (
                  <div className="space-y-2">
                    <Input
                      value={attachmentName}
                      onChange={(e) => setAttachmentName(e.target.value)}
                      placeholder="File name"
                    />
                    <Textarea
                      value={attachmentUrl}
                      onChange={(e) => setAttachmentUrl(e.target.value)}
                      placeholder="https://…"
                      rows={2}
                    />
                    <Button
                      size="sm"
                      disabled={!attachmentName}
                      onClick={() => addAttachment.mutate()}
                    >
                      Attach
                    </Button>
                  </div>
                ) : null}
              </section>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Loading…</p>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
