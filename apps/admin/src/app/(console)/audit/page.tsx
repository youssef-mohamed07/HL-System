'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Input } from '@hl/ui';
import { ScrollText } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { formatWhen, type AuditRow, type Paginated } from '@/lib/platform-types';
import { Panel, StatCard } from '@/components/stat-card';

export default function AuditPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [action, setAction] = useState('');

  const audit = useQuery({
    queryKey: ['platform-audit', accessToken, action],
    enabled: Boolean(accessToken),
    queryFn: () => {
      const params = new URLSearchParams({ page: '1', limit: '100' });
      if (action.trim()) params.set('action', action.trim());
      return apiFetch<Paginated<AuditRow>>(`/platform/audit?${params}`, {
        accessToken: accessToken!,
      });
    },
  });

  return (
    <div className="space-y-8">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          Platform
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Audit log</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Every platform control action — create, suspend, plan changes, user status, and more.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Events loaded"
          value={audit.data?.total ?? (audit.isLoading ? '…' : 0)}
          icon={ScrollText}
        />
        <StatCard
          label="Showing"
          value={audit.data?.items.length ?? 0}
          delta={action ? `Filter: ${action}` : 'All actions'}
        />
      </div>

      <Panel title="Activity">
        <div className="mb-4">
          <Input
            className="max-w-sm"
            placeholder="Filter by action (e.g. tenant, plan, user)…"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          />
        </div>

        {audit.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : audit.isError ? (
          <p className="text-sm text-red-600">{(audit.error as Error).message}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border/60">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium">Resource</th>
                </tr>
              </thead>
              <tbody>
                {(audit.data?.items ?? []).map((row) => (
                  <tr key={row.id} className="border-b border-border/50 last:border-0 align-top">
                    <td className="px-4 py-3 text-muted-foreground">{formatWhen(row.createdAt)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{row.action}</p>
                      {row.metadata && Object.keys(row.metadata).length ? (
                        <pre className="mt-1 max-w-xs overflow-hidden text-[11px] text-muted-foreground">
                          {JSON.stringify(row.metadata)}
                        </pre>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {row.actorPlatform
                        ? `${row.actorPlatform.firstName} ${row.actorPlatform.lastName}`
                        : row.actorUser
                          ? `${row.actorUser.firstName} ${row.actorUser.lastName}`
                          : 'System'}
                      <p className="text-xs text-muted-foreground">
                        {row.actorPlatform?.email ?? row.actorUser?.email ?? '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {row.tenant ? (
                        <Link href={`/tenants/${row.tenant.id}`} className="hover:underline">
                          {row.tenant.name}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.resource ? <Badge variant="outline">{row.resource}</Badge> : '—'}
                    </td>
                  </tr>
                ))}
                {!audit.data?.items.length ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      No audit events yet. Make a change in Companies, Plans, or Users.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
