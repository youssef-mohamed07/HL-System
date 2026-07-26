'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
  cn,
} from '@hl/ui';
import {
  ChevronDown,
  Copy,
  KeyRound,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';

type Permission = { id: string; key: string; description?: string | null };

type RoleUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
};

type Role = {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  audience?: 'INTERNAL' | 'CLIENT';
  isSystem?: boolean;
  rolePermissions: Array<{ permission: Permission }>;
  _count?: { userRoles: number };
  userRoles?: Array<{ user: RoleUser }>;
};

type DirectoryUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  userRoles: Array<{
    role: { id: string; key: string; name: string; audience?: 'INTERNAL' | 'CLIENT' };
  }>;
  clientAccess?: Array<{ clientId: string; client: { id: string; name: string } }>;
};

type ViewTab = 'permissions' | 'people' | 'directory';

const NS_LABELS: Record<string, string> = {
  approval: 'Approvals',
  brief: 'Briefs',
  business_unit: 'Business units',
  calendar: 'Calendar',
  client_workspace: 'Client workspaces',
  comment: 'Comments',
  content: 'Content / Social',
  crm: 'CRM',
  custom_field: 'Custom fields',
  deliverable: 'Deliverables',
  department: 'Departments',
  file: 'Files',
  finance: 'Finance',
  integration: 'Integrations',
  invoice: 'Invoices',
  label: 'Labels',
  leave: 'Leave',
  meeting: 'Meetings',
  message: 'Inbox',
  notification: 'Notifications',
  permission: 'Permissions',
  platform: 'Platform',
  position: 'Positions',
  project: 'Projects',
  report: 'Reports',
  role: 'Roles',
  service: 'Services',
  tag: 'Tags',
  task: 'Tasks',
  team: 'Teams',
  tenant: 'Organization',
  ticket: 'Help desk',
  user: 'Users',
};

function humanPerm(key: string) {
  const [ns, ...rest] = key.split(':');
  const action = rest.join(':') || key;
  const actionLabel = action.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const group = NS_LABELS[ns ?? ''] ?? (ns ?? 'Other').replaceAll('_', ' ');
  return { group, actionLabel, short: `${actionLabel}` };
}

function personName(u: { firstName?: string; lastName?: string; email?: string }) {
  const name = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
  return name || u.email || 'User';
}

function initials(u: { firstName?: string; lastName?: string; email?: string }) {
  const a = (u.firstName?.[0] ?? '').toUpperCase();
  const b = (u.lastName?.[0] ?? '').toUpperCase();
  if (a || b) return `${a}${b}`;
  return (u.email?.[0] ?? '?').toUpperCase();
}

export default function RolesPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canAssign = useAuthStore((s) => s.can('permission:assign'));
  const canRoleWrite = useAuthStore((s) => s.can('role:write'));
  const canUserWrite = useAuthStore((s) => s.can('user:write'));
  const canManagePeople = canAssign || canUserWrite;
  const canManageRoles = canAssign || canRoleWrite;
  const qc = useQueryClient();

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [tab, setTab] = useState<ViewTab>('permissions');
  const [permSearch, setPermSearch] = useState('');
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addUserId, setAddUserId] = useState('');
  const [editUser, setEditUser] = useState<DirectoryUser | null>(null);
  const [editRoleIds, setEditRoleIds] = useState<Set<string>>(new Set());
  const [editClientIds, setEditClientIds] = useState<Set<string>>(new Set());
  const [dirSearch, setDirSearch] = useState('');
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [createAudience, setCreateAudience] = useState<'INTERNAL' | 'CLIENT'>('INTERNAL');
  const [duplicateFromRoleId, setDuplicateFromRoleId] = useState('');

  const permissions = useQuery({
    queryKey: ['rbac-permissions', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Permission[]>('/rbac/permissions', { accessToken: accessToken! }),
  });

  const roles = useQuery({
    queryKey: ['rbac-roles', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Role[]>('/rbac/roles', { accessToken: accessToken! }),
  });

  const directory = useQuery({
    queryKey: ['rbac-users', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<DirectoryUser[]>('/rbac/users', { accessToken: accessToken! }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-rbac', accessToken],
    enabled: Boolean(accessToken && editUser),
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string }> }>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const selected = useMemo(() => {
    const list = roles.data ?? [];
    return list.find((r) => r.id === selectedRoleId) ?? list[0] ?? null;
  }, [roles.data, selectedRoleId]);

  useEffect(() => {
    if (!selectedRoleId && roles.data?.[0]) setSelectedRoleId(roles.data[0].id);
  }, [roles.data, selectedRoleId]);

  const roleUsers = useQuery({
    queryKey: ['rbac-role-users', selected?.id, accessToken],
    enabled: Boolean(accessToken && selected?.id && tab === 'people'),
    queryFn: () =>
      apiFetch<{ users: RoleUser[] }>(`/rbac/roles/${selected!.id}/users`, {
        accessToken: accessToken!,
      }),
  });

  const selectedKeys = useMemo(
    () => new Set(selected?.rolePermissions.map((rp) => rp.permission.key) ?? []),
    [selected],
  );
  const activeKeys = draft ?? selectedKeys;
  const dirty = Boolean(draft);

  const grouped = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    const map = new Map<string, Permission[]>();
    for (const p of permissions.data ?? []) {
      if (
        q &&
        !p.key.toLowerCase().includes(q) &&
        !(p.description ?? '').toLowerCase().includes(q)
      ) {
        continue;
      }
      const ns = p.key.split(':')[0] ?? 'other';
      if (!map.has(ns)) map.set(ns, []);
      map.get(ns)!.push(p);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [permissions.data, permSearch]);

  const stats = useMemo(() => {
    const roleList = roles.data ?? [];
    const totalPerms = permissions.data?.length ?? 0;
    const people = directory.data?.length ?? 0;
    const seated = roleList.reduce((n, r) => n + (r._count?.userRoles ?? 0), 0);
    return { roles: roleList.length, totalPerms, people, seated };
  }, [roles.data, permissions.data, directory.data]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['rbac-roles'] });
    void qc.invalidateQueries({ queryKey: ['rbac-role-users'] });
    void qc.invalidateQueries({ queryKey: ['rbac-users'] });
  };

  const save = useMutation({
    mutationFn: () =>
      apiFetch(`/rbac/roles/${selected!.id}/permissions`, {
        method: 'PUT',
        accessToken: accessToken!,
        body: JSON.stringify({ permissionKeys: Array.from(activeKeys) }),
      }),
    onSuccess: () => {
      setDraft(null);
      invalidate();
    },
  });

  const assignUser = useMutation({
    mutationFn: () =>
      apiFetch(`/rbac/roles/${selected!.id}/users`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ userId: addUserId }),
      }),
    onSuccess: () => {
      setAddOpen(false);
      setAddUserId('');
      invalidate();
    },
  });

  const removeUser = useMutation({
    mutationFn: (userId: string) =>
      apiFetch(`/rbac/roles/${selected!.id}/users/${userId}`, {
        method: 'DELETE',
        accessToken: accessToken!,
      }),
    onSuccess: invalidate,
  });

  const saveUserRoles = useMutation({
    mutationFn: async () => {
      await apiFetch(`/rbac/users/${editUser!.id}/roles`, {
        method: 'PUT',
        accessToken: accessToken!,
        body: JSON.stringify({ roleIds: Array.from(editRoleIds) }),
      });
      const selectedAudience = (roles.data ?? [])
        .filter((role) => editRoleIds.has(role.id))
        .map((role) => role.audience ?? 'INTERNAL');
      const isClient = selectedAudience.includes('CLIENT');
      await apiFetch(`/rbac/users/${editUser!.id}/client-access`, {
        method: 'PUT',
        accessToken: accessToken!,
        body: JSON.stringify({ clientIds: isClient ? Array.from(editClientIds) : [] }),
      });
    },
    onSuccess: () => {
      setEditUser(null);
      invalidate();
    },
  });

  const createRole = useMutation({
    mutationFn: () =>
      apiFetch<Role>('/rbac/roles', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          name: createName.trim(),
          description: createDescription.trim() || undefined,
          audience: createAudience,
          permissionKeys: duplicateFromRoleId ? [] : [],
          duplicateFromRoleId: duplicateFromRoleId || undefined,
        }),
      }),
    onSuccess: (role) => {
      setCreateOpen(false);
      setCreateName('');
      setCreateDescription('');
      setDuplicateFromRoleId('');
      setSelectedRoleId(role.id);
      setDraft(null);
      invalidate();
    },
  });

  const deleteRole = useMutation({
    mutationFn: () =>
      apiFetch(`/rbac/roles/${selected!.id}`, {
        method: 'DELETE',
        accessToken: accessToken!,
      }),
    onSuccess: () => {
      setSelectedRoleId(null);
      setDraft(null);
      invalidate();
    },
  });

  const resetRole = useMutation({
    mutationFn: () =>
      apiFetch(`/rbac/roles/${selected!.id}/reset`, {
        method: 'POST',
        accessToken: accessToken!,
      }),
    onSuccess: () => {
      setDraft(null);
      invalidate();
    },
  });

  function toggleKey(key: string, on: boolean) {
    const next = new Set(activeKeys);
    if (on) next.add(key);
    else next.delete(key);
    setDraft(next);
  }

  function setGroup(keys: string[], on: boolean) {
    const next = new Set(activeKeys);
    for (const k of keys) {
      if (on) next.add(k);
      else next.delete(k);
    }
    setDraft(next);
  }

  const peopleOnRole = roleUsers.data?.users ?? selected?.userRoles?.map((ur) => ur.user) ?? [];
  const assignedIds = new Set(peopleOnRole.map((u) => u.id));

  const filteredDirectory = useMemo(() => {
    const q = dirSearch.trim().toLowerCase();
    return (directory.data ?? []).filter((u) => {
      if (!q) return true;
      const hay =
        `${u.firstName} ${u.lastName} ${u.email} ${u.userRoles.map((r) => r.role.name).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [directory.data, dirSearch]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Settings"
        title="Roles & access"
        description="Control permissions per role, and who sits in each one."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageRoles ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setCreateAudience('INTERNAL');
                  setDuplicateFromRoleId('');
                  setCreateOpen(true);
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Create role
              </Button>
            ) : null}
            {canManageRoles && selected ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setCreateName(`${selected.name} copy`);
                  setCreateDescription(selected.description ?? '');
                  setCreateAudience(selected.audience ?? 'INTERNAL');
                  setDuplicateFromRoleId(selected.id);
                  setCreateOpen(true);
                }}
              >
                <Copy className="mr-1.5 h-4 w-4" />
                Duplicate
              </Button>
            ) : null}
            {canAssign && selected?.isSystem ? (
              <Button
                size="sm"
                variant="outline"
                disabled={resetRole.isPending}
                onClick={() => resetRole.mutate()}
              >
                <RotateCcw className="mr-1.5 h-4 w-4" />
                Reset preset
              </Button>
            ) : null}
            {canRoleWrite && selected && !selected.isSystem ? (
              <Button
                size="sm"
                variant="outline"
                disabled={deleteRole.isPending}
                onClick={() => {
                  if (confirm(`Delete role “${selected.name}”?`)) deleteRole.mutate();
                }}
              >
                <Trash2 className="mr-1.5 h-4 w-4" />
                Delete
              </Button>
            ) : null}
            {canAssign && selected && tab === 'permissions' ? (
              <Button size="sm" disabled={save.isPending || !dirty} onClick={() => save.mutate()}>
                <Save className="mr-1.5 h-4 w-4" />
                Save
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-border/70 bg-card/60 px-4 py-2.5 text-sm">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Shield className="h-3.5 w-3.5" />
          <strong className="text-foreground">{stats.roles}</strong> roles
        </span>
        <span className="text-border">·</span>
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <KeyRound className="h-3.5 w-3.5" />
          <strong className="text-foreground">{stats.totalPerms}</strong> permissions
        </span>
        <span className="text-border">·</span>
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          <strong className="text-foreground">{stats.people}</strong> people
        </span>
        <span className="text-border">·</span>
        <span className="text-muted-foreground">
          <strong className="text-foreground">{stats.seated}</strong> seats
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['permissions', 'Permissions'],
            ['people', 'People on role'],
            ['directory', 'All users'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-medium transition',
              tab === key
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'directory' ? (
        <section className="space-y-3">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-9 pl-9"
              placeholder="Search people or roles…"
              value={dirSearch}
              onChange={(e) => setDirSearch(e.target.value)}
            />
          </div>
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70">
            {filteredDirectory.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-[10px] font-semibold text-sky-700">
                    {initials(u)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{personName(u)}</p>
                    <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {u.userRoles.length === 0 ? (
                    <Badge variant="secondary">No role</Badge>
                  ) : (
                    u.userRoles.map((ur) => (
                      <Badge key={ur.role.id} variant="outline" className="text-[10px]">
                        {ur.role.audience === 'CLIENT' ? 'Client · ' : ''}
                        {ur.role.name}
                      </Badge>
                    ))
                  )}
                  {(u.clientAccess?.length ?? 0) > 0 ? (
                    <Badge variant="secondary" className="text-[10px]">
                      {u.clientAccess!.length} client link{u.clientAccess!.length === 1 ? '' : 's'}
                    </Badge>
                  ) : null}
                  {canManagePeople ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7"
                      onClick={() => {
                        setEditUser(u);
                        setEditRoleIds(new Set(u.userRoles.map((ur) => ur.role.id)));
                        setEditClientIds(new Set((u.clientAccess ?? []).map((c) => c.clientId)));
                      }}
                    >
                      Edit
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
            {filteredDirectory.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                No people found.
              </p>
            ) : null}
          </div>
        </section>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[200px_minmax(0,1fr)]">
          <aside className="max-h-[min(70vh,640px)] space-y-1 overflow-y-auto rounded-2xl border border-border/70 bg-card/40 p-1.5 lg:sticky lg:top-24">
            {(roles.data ?? []).map((role) => {
              const active = selected?.id === role.id;
              const count = role._count?.userRoles ?? 0;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    setSelectedRoleId(role.id);
                    setDraft(null);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left transition',
                    active ? 'bg-primary/10 text-primary' : 'hover:bg-muted/60',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium leading-tight">{role.name}</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {role.audience === 'CLIENT' ? 'Client' : 'Internal'} · {role.key}
                    </p>
                  </div>
                  <Badge variant="secondary" className="h-5 shrink-0 px-1.5 text-[10px]">
                    {count}
                  </Badge>
                </button>
              );
            })}
          </aside>

          <section className="min-w-0 space-y-3">
            {selected ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold leading-tight">{selected.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      {selected.audience === 'CLIENT' ? 'Client' : 'Internal'} · {activeKeys.size}{' '}
                      permissions · {selected._count?.userRoles ?? 0} people
                      {dirty ? ' · unsaved' : ''}
                    </p>
                  </div>
                  {tab === 'permissions' && dirty ? (
                    <Badge variant="outline" className="border-amber-500/40 text-amber-700">
                      Unsaved
                    </Badge>
                  ) : null}
                </div>

                {tab === 'permissions' ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative min-w-[180px] flex-1">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          className="h-8 pl-8 text-sm"
                          placeholder="Filter permissions…"
                          value={permSearch}
                          onChange={(e) => setPermSearch(e.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        className="text-xs font-medium text-primary hover:underline"
                        onClick={() => setOpenGroups(new Set(grouped.map(([ns]) => ns)))}
                      >
                        Expand all
                      </button>
                      <button
                        type="button"
                        className="text-xs text-muted-foreground hover:underline"
                        onClick={() => setOpenGroups(new Set())}
                      >
                        Collapse
                      </button>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-border/70">
                      {grouped.map(([ns, perms]) => {
                        const label = NS_LABELS[ns] ?? ns.replaceAll('_', ' ');
                        const allOn = perms.every((p) => activeKeys.has(p.key));
                        const onCount = perms.filter((p) => activeKeys.has(p.key)).length;
                        const keys = perms.map((p) => p.key);
                        const forcedOpen = Boolean(permSearch.trim());
                        const open = forcedOpen || openGroups.has(ns);
                        return (
                          <div key={ns} className="border-b border-border/60 last:border-b-0">
                            <div className="flex items-center gap-1 bg-muted/30 px-2">
                              <button
                                type="button"
                                className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm font-medium"
                                onClick={() => {
                                  setOpenGroups((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(ns)) next.delete(ns);
                                    else next.add(ns);
                                    return next;
                                  });
                                }}
                              >
                                <ChevronDown
                                  className={cn(
                                    'h-3.5 w-3.5 shrink-0 text-muted-foreground transition',
                                    open ? 'rotate-0' : '-rotate-90',
                                  )}
                                />
                                <span className="truncate">{label}</span>
                                <span className="text-xs font-normal text-muted-foreground">
                                  {onCount}/{perms.length}
                                </span>
                              </button>
                              {canAssign ? (
                                <button
                                  type="button"
                                  className="shrink-0 px-2 py-1 text-[11px] font-medium text-primary hover:underline"
                                  onClick={() => setGroup(keys, !allOn)}
                                >
                                  {allOn ? 'Clear' : 'All'}
                                </button>
                              ) : null}
                            </div>
                            {open ? (
                              <div className="grid gap-0.5 px-2 py-1.5 sm:grid-cols-2">
                                {perms.map((p) => {
                                  const { actionLabel } = humanPerm(p.key);
                                  const checked = activeKeys.has(p.key);
                                  return (
                                    <label
                                      key={p.id}
                                      className={cn(
                                        'flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition',
                                        checked ? 'bg-primary/5' : 'hover:bg-muted/40',
                                        !canAssign && 'cursor-default',
                                      )}
                                      title={p.description || p.key}
                                    >
                                      <Checkbox
                                        checked={checked}
                                        disabled={!canAssign}
                                        onCheckedChange={(v) => toggleKey(p.key, Boolean(v))}
                                      />
                                      <span className="min-w-0 truncate">
                                        <span className="font-medium">{actionLabel}</span>
                                        <span className="ml-1.5 text-[11px] text-muted-foreground">
                                          {p.key}
                                        </span>
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">People · {peopleOnRole.length}</p>
                      {canManagePeople ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          onClick={() => setAddOpen(true)}
                        >
                          <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                          Assign
                        </Button>
                      ) : null}
                    </div>
                    <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70">
                      {peopleOnRole.length === 0 ? (
                        <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                          Nobody has this role yet.
                        </li>
                      ) : (
                        peopleOnRole.map((u) => (
                          <li key={u.id} className="flex items-center gap-2.5 px-3 py-2">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-[10px] font-semibold text-sky-700">
                              {initials(u)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{personName(u)}</p>
                              <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                            </div>
                            {canManagePeople ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7"
                                disabled={removeUser.isPending}
                                onClick={() => removeUser.mutate(u.id)}
                              >
                                Remove
                              </Button>
                            ) : null}
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No roles in this company yet.</p>
            )}
          </section>
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assign to {selected?.name}</DialogTitle>
            <DialogDescription>
              Give this role to someone in your company. They pick up its permissions on next
              login/refresh.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label>Person</Label>
            <NativeSelect
              value={addUserId}
              onChange={(e) => setAddUserId(e.target.value)}
              className="h-10 w-full"
            >
              <option value="">Select user</option>
              {(directory.data ?? [])
                .filter((u) => !assignedIds.has(u.id))
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {personName(u)} · {u.email}
                  </option>
                ))}
            </NativeSelect>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!addUserId || assignUser.isPending}
              onClick={() => assignUser.mutate()}
            >
              Assign role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{duplicateFromRoleId ? 'Duplicate role' : 'Create role'}</DialogTitle>
            <DialogDescription>
              Custom roles are tenant-owned. Audience cannot mix Internal and Client on the same
              person.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={createName} onChange={(e) => setCreateName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Audience</Label>
              <NativeSelect
                value={createAudience}
                onChange={(e) => setCreateAudience(e.target.value as 'INTERNAL' | 'CLIENT')}
                className="h-10 w-full"
              >
                <option value="INTERNAL">Internal team</option>
                <option value="CLIENT">Client portal</option>
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!createName.trim() || createRole.isPending}
              onClick={() => createRole.mutate()}
            >
              {duplicateFromRoleId ? 'Duplicate' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editUser)}
        onOpenChange={(open) => {
          if (!open) setEditUser(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Roles for {editUser ? personName(editUser) : ''}</DialogTitle>
            <DialogDescription>
              Pick every role this person should have. Internal and Client roles cannot be mixed.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[50vh] space-y-2 overflow-y-auto py-2">
            {(roles.data ?? []).map((role) => {
              const checked = editRoleIds.has(role.id);
              const selectedAudience = (roles.data ?? [])
                .filter((r) => editRoleIds.has(r.id))
                .map((r) => r.audience ?? 'INTERNAL')[0];
              const lockedOut =
                Boolean(selectedAudience) &&
                !checked &&
                (role.audience ?? 'INTERNAL') !== selectedAudience;
              return (
                <label
                  key={role.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm',
                    checked ? 'border-primary/30 bg-primary/5' : 'border-border/60',
                    lockedOut && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <Checkbox
                    checked={checked}
                    disabled={lockedOut}
                    onCheckedChange={(v) => {
                      const next = new Set(editRoleIds);
                      if (v) next.add(role.id);
                      else next.delete(role.id);
                      setEditRoleIds(next);
                    }}
                  />
                  <span className="min-w-0">
                    <span className="font-medium">{role.name}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {role.audience === 'CLIENT' ? 'Client' : 'Internal'} · {role.key}
                    </span>
                  </span>
                </label>
              );
            })}
            {(() => {
              const isClient = (roles.data ?? [])
                .filter((role) => editRoleIds.has(role.id))
                .some((role) => role.audience === 'CLIENT');
              if (!isClient) return null;
              return (
                <div className="space-y-2 rounded-xl border border-border/60 p-3">
                  <p className="text-sm font-medium">Linked CRM clients</p>
                  <p className="text-xs text-muted-foreground">
                    Client users only see data for these accounts.
                  </p>
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {(clients.data?.items ?? []).map((client) => {
                      const checked = editClientIds.has(client.id);
                      return (
                        <label
                          key={client.id}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-sm"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(v) => {
                              const next = new Set(editClientIds);
                              if (v) next.add(client.id);
                              else next.delete(client.id);
                              setEditClientIds(next);
                            }}
                          />
                          <span>{client.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>
              Cancel
            </Button>
            <Button disabled={saveUserRoles.isPending} onClick={() => saveUserRoles.mutate()}>
              Save roles
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
