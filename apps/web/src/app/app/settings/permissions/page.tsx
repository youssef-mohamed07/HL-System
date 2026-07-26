'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Checkbox, Input, cn } from '@hl/ui';
import { ChevronDown, KeyRound, Search, Shield, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';

type Permission = { id: string; key: string; description?: string | null };

type Role = {
  id: string;
  key: string;
  name: string;
  rolePermissions: Array<{ permission: Permission }>;
  _count?: { userRoles: number };
};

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

function actionLabel(key: string) {
  const parts = key.split(':');
  const action = parts.slice(1).join(':') || key;
  return action.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function PermissionsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canAssign = useAuthStore((s) => s.can('permission:assign'));
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());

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

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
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
  }, [permissions.data, search]);

  useEffect(() => {
    if (search.trim()) {
      setOpenGroups(new Set(grouped.map(([ns]) => ns)));
      return;
    }
  }, [search, grouped]);

  useEffect(() => {
    if (selectedKey) return;
    const first = permissions.data?.[0]?.key;
    if (first) setSelectedKey(first);
  }, [permissions.data, selectedKey]);

  const selected = useMemo(
    () => (permissions.data ?? []).find((p) => p.key === selectedKey) ?? null,
    [permissions.data, selectedKey],
  );

  const rolesWithPerm = useMemo(() => {
    if (!selectedKey) return { granted: [] as Role[], missing: [] as Role[] };
    const granted: Role[] = [];
    const missing: Role[] = [];
    for (const role of roles.data ?? []) {
      const has = role.rolePermissions.some((rp) => rp.permission.key === selectedKey);
      if (has) granted.push(role);
      else missing.push(role);
    }
    return { granted, missing };
  }, [roles.data, selectedKey]);

  const roleCoverage = useMemo(() => {
    const map = new Map<string, number>();
    for (const role of roles.data ?? []) {
      for (const rp of role.rolePermissions) {
        map.set(rp.permission.key, (map.get(rp.permission.key) ?? 0) + 1);
      }
    }
    return map;
  }, [roles.data]);

  const toggleRole = useMutation({
    mutationFn: async ({ role, enable }: { role: Role; enable: boolean }) => {
      if (!selectedKey) return;
      const keys = new Set(role.rolePermissions.map((rp) => rp.permission.key));
      if (enable) keys.add(selectedKey);
      else keys.delete(selectedKey);
      return apiFetch(`/rbac/roles/${role.id}/permissions`, {
        method: 'PUT',
        accessToken: accessToken!,
        body: JSON.stringify({ permissionKeys: Array.from(keys) }),
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['rbac-roles'] });
    },
  });

  const nsLabel = (ns: string) => NS_LABELS[ns] ?? ns.replaceAll('_', ' ');

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Settings"
        title="Permissions"
        description="Catalog of platform keys — pick one and grant or revoke it on any role."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link href="/app/settings/roles">Open roles matrix</Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-border/70 bg-card/60 px-4 py-2.5 text-sm">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <KeyRound className="h-3.5 w-3.5" />
          <strong className="text-foreground">{permissions.data?.length ?? 0}</strong> keys
        </span>
        <span className="text-border">·</span>
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Shield className="h-3.5 w-3.5" />
          <strong className="text-foreground">{grouped.length}</strong> groups
        </span>
        <span className="text-border">·</span>
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          <strong className="text-foreground">{roles.data?.length ?? 0}</strong> roles
        </span>
        {!canAssign ? (
          <>
            <span className="text-border">·</span>
            <span className="text-xs text-amber-700">
              View only — need permission:assign to edit
            </span>
          </>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-8 pl-8 text-sm"
                placeholder="Search keys…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="text-xs font-medium text-primary hover:underline"
              onClick={() => setOpenGroups(new Set(grouped.map(([ns]) => ns)))}
            >
              Expand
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
              const open = Boolean(search.trim()) || openGroups.has(ns);
              return (
                <div key={ns} className="border-b border-border/60 last:border-b-0">
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 bg-muted/30 px-3 py-2 text-left text-sm font-medium"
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
                    <span className="truncate">{nsLabel(ns)}</span>
                    <Badge variant="secondary" className="ml-auto h-5 px-1.5 text-[10px]">
                      {perms.length}
                    </Badge>
                  </button>
                  {open ? (
                    <div className="grid gap-0.5 px-2 py-1.5 sm:grid-cols-2">
                      {perms.map((p) => {
                        const active = selectedKey === p.key;
                        const coverage = roleCoverage.get(p.key) ?? 0;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setSelectedKey(p.key)}
                            className={cn(
                              'flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition',
                              active ? 'bg-primary/10 text-primary' : 'hover:bg-muted/50',
                            )}
                          >
                            <span className="min-w-0 truncate">
                              <span className="font-medium">{actionLabel(p.key)}</span>
                              <span className="ml-1.5 text-[11px] text-muted-foreground">
                                {p.key}
                              </span>
                            </span>
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              {coverage}r
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
            {grouped.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                No permissions match.
              </p>
            ) : null}
          </div>
        </section>

        <aside className="h-fit space-y-3 rounded-2xl border border-border/70 bg-card/70 p-4 lg:sticky lg:top-24">
          {!selected ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Select a permission to control roles.
            </p>
          ) : (
            <>
              <div className="space-y-1">
                <Badge variant="outline">{selected.key.split(':')[0]}</Badge>
                <h3 className="text-base font-semibold leading-snug">
                  {actionLabel(selected.key)}
                </h3>
                <p className="font-mono text-[11px] text-muted-foreground">{selected.key}</p>
                {selected.description ? (
                  <p className="text-sm text-muted-foreground">{selected.description}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Granted · {rolesWithPerm.granted.length}
                </p>
                {rolesWithPerm.granted.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No roles have this yet.</p>
                ) : (
                  <ul className="space-y-1">
                    {rolesWithPerm.granted.map((role) => (
                      <li
                        key={role.id}
                        className="flex items-center gap-2 rounded-lg bg-emerald-500/5 px-2 py-1.5"
                      >
                        <Checkbox
                          checked
                          disabled={!canAssign || toggleRole.isPending}
                          onCheckedChange={() => toggleRole.mutate({ role, enable: false })}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{role.name}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {role._count?.userRoles ?? 0} people
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Not granted · {rolesWithPerm.missing.length}
                </p>
                {rolesWithPerm.missing.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Every role has this key.</p>
                ) : (
                  <ul className="max-h-56 space-y-1 overflow-y-auto">
                    {rolesWithPerm.missing.map((role) => (
                      <li
                        key={role.id}
                        className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/40"
                      >
                        <Checkbox
                          checked={false}
                          disabled={!canAssign || toggleRole.isPending}
                          onCheckedChange={() => toggleRole.mutate({ role, enable: true })}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{role.name}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {role._count?.userRoles ?? 0} people
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {!canAssign ? (
                <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  Sign in as Company Owner to grant or revoke.
                </p>
              ) : null}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
