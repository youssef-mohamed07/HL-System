'use client';

import { useEffect, useMemo, useState } from 'react';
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
import { Building2, FolderKanban, Plus, UserPlus, UsersRound } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { StatsCard } from '@/components/os/stats-card';

type TeamMemberPreview = {
  id: string;
  role: string;
  status: string;
  user: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  };
};

type Team = {
  id: string;
  name: string;
  key: string;
  description?: string | null;
  status: string;
  businessUnitId: string;
  businessUnit?: { id: string; name: string; key: string } | null;
  members?: TeamMemberPreview[];
  _count?: { members?: number; projects?: number };
};

type TeamMemberRow = {
  id: string;
  role: string;
  status: string;
  user?: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  } | null;
  position?: { id: string; name: string } | null;
};

function initials(
  u?: {
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  } | null,
) {
  const a = (u?.firstName?.[0] ?? '').toUpperCase();
  const b = (u?.lastName?.[0] ?? '').toUpperCase();
  if (a || b) return `${a}${b}` || '?';
  return (u?.email?.[0] ?? '?').toUpperCase();
}

function personName(
  u?: {
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  } | null,
) {
  if (!u) return 'Unknown';
  const name = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
  return name || u.email || 'Unknown';
}

function avatarTone(seed: string) {
  const tones = [
    'bg-sky-500/15 text-sky-700',
    'bg-teal-500/15 text-teal-700',
    'bg-amber-500/15 text-amber-800',
    'bg-fuchsia-500/15 text-fuchsia-700',
    'bg-indigo-500/15 text-indigo-700',
  ];
  let n = 0;
  for (let i = 0; i < seed.length; i += 1) n += seed.charCodeAt(i);
  return tones[n % tones.length]!;
}

function statusTone(status: string) {
  switch (status) {
    case 'ACTIVE':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700';
    case 'INACTIVE':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-700';
    case 'ARCHIVED':
      return 'border-border bg-muted text-muted-foreground';
    default:
      return 'border-border bg-muted/60 text-muted-foreground';
  }
}

export default function TeamsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('team:write'));
  const qc = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [buFilter, setBuFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);

  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [businessUnitId, setBusinessUnitId] = useState('');
  const [status, setStatus] = useState('ACTIVE');

  const [memberUserId, setMemberUserId] = useState('');
  const [memberRole, setMemberRole] = useState('MEMBER');

  const units = useQuery({
    queryKey: ['business-units-options', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string; key: string }>>('/business-units?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const teams = useQuery({
    queryKey: ['teams', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Paginated<Team>>('/teams?limit=100', { accessToken: accessToken! }),
  });

  const members = useQuery({
    queryKey: ['team-members', selectedId, accessToken],
    enabled: Boolean(accessToken && selectedId),
    queryFn: () =>
      apiFetch<Paginated<TeamMemberRow>>(`/team-members?teamId=${selectedId}&limit=100`, {
        accessToken: accessToken!,
      }),
  });

  const users = useQuery({
    queryKey: ['users-mini-teams', accessToken],
    enabled: Boolean(accessToken && canWrite && addMemberOpen),
    queryFn: () =>
      apiFetch<Paginated<{ id: string; firstName?: string; lastName?: string; email?: string }>>(
        '/users?limit=100',
        { accessToken: accessToken! },
      ),
  });

  const allTeams = teams.data?.items ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allTeams.filter((t) => {
      if (buFilter !== 'ALL' && t.businessUnitId !== buFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.key.toLowerCase().includes(q) ||
        (t.businessUnit?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [allTeams, buFilter, statusFilter, search]);

  useEffect(() => {
    if (!selectedId && filtered.length) setSelectedId(filtered[0]!.id);
  }, [filtered, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    if (!filtered.some((t) => t.id === selectedId)) {
      setSelectedId(filtered[0]?.id ?? null);
    }
  }, [filtered, selectedId]);

  const selected = useMemo(
    () => allTeams.find((t) => t.id === selectedId) ?? null,
    [allTeams, selectedId],
  );

  const stats = useMemo(() => {
    const memberTotal = allTeams.reduce((n, t) => n + (t._count?.members ?? 0), 0);
    const projectTotal = allTeams.reduce((n, t) => n + (t._count?.projects ?? 0), 0);
    const unitsCovered = new Set(allTeams.map((t) => t.businessUnitId)).size;
    const active = allTeams.filter((t) => t.status === 'ACTIVE').length;
    return { memberTotal, projectTotal, unitsCovered, active };
  }, [allTeams]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['teams'] });
    void qc.invalidateQueries({ queryKey: ['team-members'] });
  };

  const createTeam = useMutation({
    mutationFn: () =>
      apiFetch<Team>('/teams', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          name,
          key: key || undefined,
          description: description || undefined,
          businessUnitId,
          status,
        }),
      }),
    onSuccess: (team) => {
      setCreateOpen(false);
      setName('');
      setKey('');
      setDescription('');
      setBusinessUnitId('');
      setStatus('ACTIVE');
      setSelectedId(team.id);
      invalidate();
    },
  });

  const addMember = useMutation({
    mutationFn: () =>
      apiFetch('/team-members', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          teamId: selectedId,
          userId: memberUserId,
          role: memberRole,
          businessUnitId: selected?.businessUnitId,
        }),
      }),
    onSuccess: () => {
      setAddMemberOpen(false);
      setMemberUserId('');
      setMemberRole('MEMBER');
      invalidate();
    },
  });

  const removeMember = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/team-members/${id}`, {
        method: 'DELETE',
        accessToken: accessToken!,
      }),
    onSuccess: invalidate,
  });

  const memberIdsOnTeam = useMemo(
    () => new Set((members.data?.items ?? []).map((m) => m.user?.id).filter(Boolean)),
    [members.data],
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Settings"
        title="Teams"
        description="Crews by craft — who’s on Design, Video, Dev, Content, and the rest."
        actions={
          canWrite ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              New team
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="Teams"
          value={allTeams.length}
          delta={`${stats.active} active`}
          icon={UsersRound}
        />
        <StatsCard
          label="People seated"
          value={stats.memberTotal}
          delta="Across all teams"
          delay={0.04}
        />
        <StatsCard
          label="Business units"
          value={stats.unitsCovered}
          icon={Building2}
          delay={0.08}
        />
        <StatsCard
          label="Linked projects"
          value={stats.projectTotal}
          icon={FolderKanban}
          delay={0.12}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setBuFilter('ALL')}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-medium transition',
              buFilter === 'ALL'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            All units
          </button>
          {(units.data?.items ?? []).map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setBuFilter(u.id)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition',
                buFilter === u.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground',
              )}
            >
              {u.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1.5">
            {(['ALL', 'ACTIVE', 'INACTIVE', 'ARCHIVED'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition',
                  statusFilter === s
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border/70 text-muted-foreground hover:text-foreground',
                )}
              >
                {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <Input
            className="h-9 w-full sm:w-56"
            placeholder="Search teams…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="grid gap-3 sm:grid-cols-2">
          {filtered.length === 0 ? (
            <div className="col-span-full rounded-[22px] border border-dashed border-border/80 px-6 py-14 text-center">
              <p className="text-sm text-muted-foreground">No teams match these filters.</p>
            </div>
          ) : (
            filtered.map((team) => {
              const active = selectedId === team.id;
              const count = team._count?.members ?? team.members?.length ?? 0;
              const preview = team.members ?? [];
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setSelectedId(team.id)}
                  className={cn(
                    'flex flex-col gap-4 rounded-[22px] border px-5 py-5 text-left transition',
                    active
                      ? 'border-primary/40 bg-primary/5 shadow-sm'
                      : 'border-border/70 bg-card/60 hover:border-primary/25 hover:bg-muted/30',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold">{team.name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {team.businessUnit?.name ?? 'Business unit'}
                      </p>
                    </div>
                    <Badge variant="outline" className={cn(statusTone(team.status))}>
                      {team.status}
                    </Badge>
                  </div>
                  {team.description ? (
                    <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {team.description}
                    </p>
                  ) : null}
                  <div className="mt-auto flex items-center justify-between gap-3">
                    <div className="flex -space-x-2">
                      {preview.length === 0 ? (
                        <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                          No members yet
                        </span>
                      ) : (
                        preview.map((m) => (
                          <span
                            key={m.id}
                            title={personName(m.user)}
                            className={cn(
                              'flex h-8 w-8 items-center justify-center rounded-full border-2 border-background text-[11px] font-semibold',
                              avatarTone(m.user.id),
                            )}
                          >
                            {initials(m.user)}
                          </span>
                        ))
                      )}
                      {count > preview.length ? (
                        <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-muted text-[11px] font-semibold text-muted-foreground">
                          +{count - preview.length}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      <p className="font-medium text-foreground">{count} members</p>
                      <p>{team._count?.projects ?? 0} projects</p>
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
              <UsersRound className="mx-auto h-8 w-8 text-muted-foreground/50" />
              <p className="mt-3 text-sm text-muted-foreground">Select a team to see the roster.</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className={cn(statusTone(selected.status))}>
                    {selected.status}
                  </Badge>
                  <Badge variant="secondary">{selected.businessUnit?.name}</Badge>
                </div>
                <h3 className="text-xl font-semibold">{selected.name}</h3>
                <p className="text-xs text-muted-foreground">{selected.key}</p>
                {selected.description ? (
                  <p className="rounded-2xl bg-muted/40 px-4 py-3 text-sm leading-relaxed">
                    {selected.description}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  Roster · {members.data?.items?.length ?? selected._count?.members ?? 0}
                </p>
                {canWrite ? (
                  <Button size="sm" variant="outline" onClick={() => setAddMemberOpen(true)}>
                    <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                    Add
                  </Button>
                ) : null}
              </div>

              <ul className="space-y-2">
                {(members.data?.items ?? []).length === 0 ? (
                  <li className="rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center text-sm text-muted-foreground">
                    Nobody on this team yet.
                  </li>
                ) : (
                  (members.data?.items ?? []).map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center gap-3 rounded-2xl border border-border/60 px-3 py-3"
                    >
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                          avatarTone(m.user?.id ?? m.id),
                        )}
                      >
                        {initials(m.user)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{personName(m.user)}</p>
                        <p className="text-xs text-muted-foreground">
                          {m.role}
                          {m.position?.name ? ` · ${m.position.name}` : ''}
                        </p>
                      </div>
                      {canWrite ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground"
                          disabled={removeMember.isPending}
                          onClick={() => removeMember.mutate(m.id)}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </li>
                  ))
                )}
              </ul>
            </>
          )}
        </aside>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New team</DialogTitle>
            <DialogDescription>
              Attach the team to a business unit so work and calendars stay scoped.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                placeholder="e.g. Motion Team"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Key (optional)</Label>
              <Input
                placeholder="motion_team"
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Business unit</Label>
              <NativeSelect
                value={businessUnitId}
                onChange={(e) => setBusinessUnitId(e.target.value)}
                className="h-10 w-full"
              >
                <option value="">Select unit</option>
                {(units.data?.items ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <NativeSelect
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-10 w-full"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="ARCHIVED">Archived</option>
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                rows={3}
                placeholder="What this crew owns…"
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
              disabled={!name.trim() || !businessUnitId || createTeam.isPending}
              onClick={() => createTeam.mutate()}
            >
              Create team
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addMemberOpen} onOpenChange={setAddMemberOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add member</DialogTitle>
            <DialogDescription>Seat someone on {selected?.name ?? 'this team'}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Person</Label>
              <NativeSelect
                value={memberUserId}
                onChange={(e) => setMemberUserId(e.target.value)}
                className="h-10 w-full"
              >
                <option value="">Select user</option>
                {(users.data?.items ?? [])
                  .filter((u) => !memberIdsOnTeam.has(u.id))
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {`${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email}
                    </option>
                  ))}
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <NativeSelect
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value)}
                className="h-10 w-full"
              >
                <option value="LEAD">Lead</option>
                <option value="MEMBER">Member</option>
                <option value="CONTRIBUTOR">Contributor</option>
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddMemberOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!memberUserId || addMember.isPending}
              onClick={() => addMember.mutate()}
            >
              Add to team
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
