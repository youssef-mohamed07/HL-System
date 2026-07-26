'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, NativeSelect, Tabs, TabsList, TabsTrigger } from '@hl/ui';
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import {
  isClientRole,
  isCompanyOwnerRole,
  isStaffRole,
  resolveExperienceRole,
} from '@/lib/agency-experience';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { StatsCard } from '@/components/os/stats-card';
import { CapacityPanel } from '@/components/calendar/capacity-panel';
import {
  CreateEventDialog,
  EventDetailDialog,
  LeaveRequestDialog,
} from '@/components/calendar/event-dialogs';
import { EventTypeLegend } from '@/components/calendar/event-chip';
import { MonthGrid } from '@/components/calendar/month-grid';
import { WeekGrid } from '@/components/calendar/week-grid';
import type {
  CalendarResponse,
  CalendarView,
  UnifiedCalendarEvent,
} from '@/components/calendar/types';
import {
  ALL_EVENT_TYPES,
  endOfMonth,
  endOfWeek,
  formatMonthLabel,
  startOfMonth,
  startOfWeek,
  styleForType,
} from '@/components/calendar/calendar-utils';

type LayoutMode = 'month' | 'week' | 'list';

export default function CalendarPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canWrite = useAuthStore((s) => s.can('calendar:write'));
  const canLeave = useAuthStore((s) => s.can('leave:write'));
  const canApproveLeave = useAuthStore((s) => s.can('leave:approve'));
  const canReadTeams = useAuthStore((s) => s.can('team:read'));
  const role = resolveExperienceRole(user);
  const client = isClientRole(role);
  const staff = isStaffRole(role);
  const manager =
    isCompanyOwnerRole(role) || role === 'ACCOUNT_MANAGER' || role === 'CREATIVE_DIRECTOR';

  const qc = useQueryClient();
  const [anchor, setAnchor] = useState(() => new Date());
  const [layout, setLayout] = useState<LayoutMode>('month');
  const [view, setView] = useState<CalendarView>(
    client ? 'milestones' : staff ? 'personal' : 'team',
  );
  const [projectId, setProjectId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [selected, setSelected] = useState<UnifiedCalendarEvent | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const range = useMemo(() => {
    if (layout === 'week') {
      return { from: startOfWeek(anchor), to: endOfWeek(anchor) };
    }
    return { from: startOfMonth(anchor), to: endOfMonth(anchor) };
  }, [anchor, layout]);

  const effectiveView: CalendarView = client
    ? 'milestones'
    : view === 'project' && !projectId
      ? manager || canReadTeams
        ? 'team'
        : 'personal'
      : view;

  const queryString = useMemo(() => {
    const params = new URLSearchParams({
      view: effectiveView,
      from: range.from.toISOString(),
      to: range.to.toISOString(),
    });
    if (projectId) params.set('projectId', projectId);
    if (teamId && effectiveView === 'team') params.set('teamId', teamId);
    if (typeFilter !== 'ALL') params.set('types', typeFilter);
    return params.toString();
  }, [effectiveView, range, projectId, teamId, typeFilter]);

  const calendar = useQuery({
    queryKey: ['calendar', queryString, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<CalendarResponse>(`/calendar?${queryString}`, {
        accessToken: accessToken!,
      }),
  });

  const projects = useQuery({
    queryKey: ['calendar-projects', accessToken],
    enabled: Boolean(accessToken) && !client,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/projects?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const teams = useQuery({
    queryKey: ['calendar-teams', accessToken],
    enabled: Boolean(accessToken) && canReadTeams,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/teams?limit=50', {
        accessToken: accessToken!,
      }),
  });

  const leavePending = useQuery({
    queryKey: ['calendar-leave-pending', accessToken],
    enabled: Boolean(accessToken) && canApproveLeave,
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          startsAt: string;
          endsAt: string;
          reason?: string;
          user: { firstName: string; lastName: string };
        }>
      >('/calendar/leave?status=PENDING', { accessToken: accessToken! }),
  });

  const integrations = useQuery({
    queryKey: ['calendar-integrations', accessToken],
    enabled: Boolean(accessToken) && manager,
    queryFn: () =>
      apiFetch<{ providers: Array<{ provider: string; status: string; ready: boolean }> }>(
        '/calendar/integrations',
        { accessToken: accessToken! },
      ),
  });

  const events = calendar.data?.events ?? [];
  const conflictCount = events.filter((e) => (e.conflictIds?.length ?? 0) > 0).length;
  const typeCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ev of events) {
      map[ev.type] = (map[ev.type] ?? 0) + 1;
    }
    return map;
  }, [events]);

  const createEvent = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiFetch('/calendar/events', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          ...body,
          ...(projectId ? { projectId } : {}),
          ...(teamId ? { teamId } : {}),
        }),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      qc.invalidateQueries({ queryKey: ['calendar'] });
    },
  });

  const createLeave = useMutation({
    mutationFn: (body: { startsAt: string; endsAt: string; reason?: string }) =>
      apiFetch('/calendar/leave', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      setLeaveOpen(false);
      qc.invalidateQueries({ queryKey: ['calendar'] });
    },
  });

  const reviewLeave = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      apiFetch(`/calendar/leave/${id}/review`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['calendar'] });
      qc.invalidateQueries({ queryKey: ['calendar-leave-pending'] });
    },
  });

  const deleteEvent = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/calendar/events/${id}`, {
        method: 'DELETE',
        accessToken: accessToken!,
      }),
    onSuccess: () => {
      setSelected(null);
      qc.invalidateQueries({ queryKey: ['calendar'] });
    },
  });

  const shift = (dir: -1 | 1) => {
    setAnchor((prev) => {
      const next = new Date(prev);
      if (layout === 'week') next.setDate(next.getDate() + dir * 7);
      else next.setMonth(next.getMonth() + dir);
      return next;
    });
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Delivery"
        title={client ? 'Project milestones' : 'Calendar'}
        description={
          client
            ? 'Track project milestones and delivery deadlines for your work.'
            : 'Tasks, meetings, deliverables, leave, and milestones — one timeline for the agency.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canLeave && !client ? (
              <Button variant="outline" onClick={() => setLeaveOpen(true)}>
                Request leave
              </Button>
            ) : null}
            {canWrite && !client ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                New event
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="In this range"
          value={events.length}
          delta={formatMonthLabel(anchor)}
          icon={CalendarDays}
        />
        <StatsCard label="Meetings" value={typeCounts.MEETING ?? 0} delay={0.04} />
        <StatsCard
          label="Tasks & deadlines"
          value={(typeCounts.TASK_DUE ?? 0) + (typeCounts.DEADLINE ?? 0)}
          delay={0.08}
        />
        <StatsCard
          label="Conflicts"
          value={conflictCount}
          delta={conflictCount ? 'Overlapping blocks' : 'Schedule looks clear'}
          icon={AlertTriangle}
          delay={0.12}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label="Previous">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>
            Today
          </Button>
          <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label="Next">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <p className="ml-2 text-base font-semibold">{formatMonthLabel(anchor)}</p>
        </div>

        <Tabs value={layout} onValueChange={(v) => setLayout(v as LayoutMode)}>
          <TabsList>
            <TabsTrigger value="month">Month</TabsTrigger>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="list">List</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-[22px] border border-border/70 bg-card/50 px-5 py-4">
        {!client ? (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">View</p>
            <NativeSelect value={view} onChange={(e) => setView(e.target.value as CalendarView)}>
              <option value="personal">Personal</option>
              {(manager || canReadTeams) && <option value="team">Team</option>}
              <option value="project">Project</option>
              <option value="milestones">Milestones</option>
            </NativeSelect>
          </div>
        ) : null}

        {!client ? (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Project</p>
            <NativeSelect
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                if (e.target.value) setView('project');
              }}
            >
              <option value="">All projects</option>
              {(projects.data?.items ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        ) : null}

        {canReadTeams && view === 'team' ? (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Team</p>
            <NativeSelect value={teamId} onChange={(e) => setTeamId(e.target.value)}>
              <option value="">All teams</option>
              {(teams.data?.items ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Type</p>
          <NativeSelect value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="ALL">All types</option>
            {ALL_EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {styleForType(t).label}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {conflictCount > 0 ? (
            <Badge variant="destructive">{conflictCount} conflicts</Badge>
          ) : (
            <Badge variant="secondary">No conflicts</Badge>
          )}
          <Badge variant="outline">{events.length} items</Badge>
        </div>
      </div>

      <EventTypeLegend />

      {calendar.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading calendar…</p>
      ) : null}

      {!calendar.isLoading && events.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-border/80 px-6 py-12 text-center">
          <p className="text-sm text-muted-foreground">Nothing scheduled in this range.</p>
          {canWrite && !client ? (
            <Button className="mt-4" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add an event
            </Button>
          ) : null}
        </div>
      ) : null}

      {layout === 'month' ? (
        <MonthGrid anchor={anchor} events={events} onSelectEvent={setSelected} />
      ) : null}
      {layout === 'week' ? (
        <WeekGrid anchor={anchor} events={events} onSelectEvent={setSelected} />
      ) : null}
      {layout === 'list' ? (
        <div className="space-y-2">
          {events.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => setSelected(ev)}
              className="flex w-full items-center justify-between rounded-xl border border-border/70 px-4 py-3 text-left transition hover:bg-accent/40"
            >
              <div>
                <p className="font-medium">{ev.title}</p>
                <p className="text-xs text-muted-foreground">
                  {ev.startsAt ? new Date(ev.startsAt).toLocaleString() : '—'}
                  {(ev.meta?.project as { name?: string } | undefined)?.name
                    ? ` · ${(ev.meta!.project as { name: string }).name}`
                    : ''}
                  {(ev.conflictIds?.length ?? 0) > 0 ? ' · Conflict' : ''}
                </p>
              </div>
              <Badge variant="outline">{styleForType(ev.type).label}</Badge>
            </button>
          ))}
          {!calendar.isLoading && events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No events in this range.</p>
          ) : null}
        </div>
      ) : null}

      {calendar.data?.capacity && (view === 'team' || manager) ? (
        <CapacityPanel
          members={calendar.data.capacity.members}
          summary={calendar.data.capacity.summary}
        />
      ) : null}

      {canApproveLeave && (leavePending.data?.length ?? 0) > 0 ? (
        <div className="space-y-3 rounded-2xl border border-border/70 p-4">
          <h3 className="text-sm font-semibold">Leave approvals</h3>
          {leavePending.data!.map((row) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/50 px-3 py-2"
            >
              <div>
                <p className="text-sm font-medium">
                  {row.user.firstName} {row.user.lastName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(row.startsAt).toLocaleDateString()} –{' '}
                  {new Date(row.endsAt).toLocaleDateString()}
                  {row.reason ? ` · ${row.reason}` : ''}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={reviewLeave.isPending}
                  onClick={() => reviewLeave.mutate({ id: row.id, status: 'REJECTED' })}
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  disabled={reviewLeave.isPending}
                  onClick={() => reviewLeave.mutate({ id: row.id, status: 'APPROVED' })}
                >
                  Approve
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {manager && integrations.data ? (
        <div className="rounded-2xl border border-dashed border-border/70 p-4">
          <h3 className="text-sm font-semibold">External calendars</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Google Calendar and Outlook adapters are ready for OAuth connection.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {integrations.data.providers.map((p) => (
              <Badge key={p.provider} variant="outline">
                {p.provider.replaceAll('_', ' ')} · {p.status}
              </Badge>
            ))}
          </div>
        </div>
      ) : null}

      <CreateEventDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        pending={createEvent.isPending}
        onSubmit={(payload) => createEvent.mutate(payload)}
      />
      <LeaveRequestDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        pending={createLeave.isPending}
        onSubmit={(payload) => createLeave.mutate(payload)}
      />
      <EventDetailDialog
        event={selected}
        onClose={() => setSelected(null)}
        canDelete={canWrite && Boolean(selected && !selected.id.includes(':'))}
        onDelete={() => selected && deleteEvent.mutate(selected.id)}
        deleting={deleteEvent.isPending}
      />
    </div>
  );
}
