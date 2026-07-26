'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, NativeSelect } from '@hl/ui';
import { Bug, Globe2, LayoutTemplate, Map, Server } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';

type Workspace = {
  id: string;
  name: string;
  status: string;
  pages: Array<{ id: string; title: string; path: string; status?: string }>;
  sitemap: Array<{ id: string; label: string; children?: string[] }>;
  wireframes: Array<{ id: string; title: string; status?: string }>;
  ui: { designSystem?: string; components?: string[] };
  development: { stack?: string; progress?: number; environments?: string[] };
  qa: { checklist?: Array<{ id: string; label: string; done?: boolean }> };
  deployment: { provider?: string; pipeline?: string };
  hosting: { provider?: string; plan?: string; region?: string };
  domain: { primary?: string; dnsStatus?: string; ssl?: boolean };
  cms: { provider?: string; collections?: string[] };
  seo: { titleTemplate?: string; sitemap?: boolean; robots?: string };
  counts?: { pages: number; sitemap: number; wireframes: number };
  client?: { id: string; name: string } | null;
  project?: { id: string; name: string } | null;
};

export default function WebsiteStudioPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('project:write'));
  const canPickClient = useAuthStore((s) => s.can('crm:read'));
  const qc = useQueryClient();
  const [clientId, setClientId] = useState('');
  const [workspaceId, setWorkspaceId] = useState('');

  const clients = useQuery({
    queryKey: ['crm-clients-mini', accessToken],
    enabled: Boolean(accessToken) && canPickClient,
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string }> }>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (clientId) p.set('clientId', clientId);
    return p.toString();
  }, [clientId]);

  const summary = useQuery({
    queryKey: ['websites-summary', qs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{ total: number; openBugs: number; byStatus: Record<string, number> }>(
        `/websites/summary${qs ? `?${qs}` : ''}`,
        { accessToken: accessToken! },
      ),
  });

  const workspaces = useQuery({
    queryKey: ['websites-workspaces', qs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{ items: Workspace[] }>(`/websites/workspaces${qs ? `?${qs}` : ''}`, {
        accessToken: accessToken!,
      }),
  });

  const activeId = workspaceId || workspaces.data?.items?.[0]?.id || '';

  const workspace = useQuery({
    queryKey: ['websites-workspace', activeId, accessToken],
    enabled: Boolean(accessToken) && Boolean(activeId),
    queryFn: () =>
      apiFetch<Workspace>(`/websites/workspaces/${activeId}`, { accessToken: accessToken! }),
  });

  const bugs = useQuery({
    queryKey: ['websites-bugs', qs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; subject: string; status: string; href: string }> }>(
        `/websites/bugs${qs ? `?${qs}` : ''}`,
        { accessToken: accessToken! },
      ),
  });

  const advance = useMutation({
    mutationFn: (status: string) =>
      apiFetch(`/websites/workspaces/${activeId}`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['websites-workspace'] });
      qc.invalidateQueries({ queryKey: ['websites-workspaces'] });
      qc.invalidateQueries({ queryKey: ['websites-summary'] });
    },
  });

  const data = workspace.data;
  const qaDone = (data?.qa?.checklist ?? []).filter((c) => c.done).length;
  const qaTotal = (data?.qa?.checklist ?? []).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Website Studio"
        description="Pages, sitemap, wireframes, UI, development, QA, bugs, deploy, hosting, domain, CMS, and SEO."
        actions={
          <div className="flex flex-wrap gap-2">
            {canPickClient ? (
              <NativeSelect value={clientId} onChange={(e) => setClientId(e.target.value)}>
                <option value="">All clients</option>
                {(clients.data?.items ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            ) : null}
            <NativeSelect value={activeId} onChange={(e) => setWorkspaceId(e.target.value)}>
              {(workspaces.data?.items ?? []).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                  {w.client ? ` · ${w.client.name}` : ''}
                </option>
              ))}
            </NativeSelect>
            {canWrite && data?.status === 'QA' ? (
              <Button disabled={advance.isPending} onClick={() => advance.mutate('DEPLOYMENT')}>
                Move to deployment
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href="/app/support">Help Desk</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Workspaces" value={String(summary.data?.total ?? 0)} />
        <StatsCard label="Open bugs" value={String(summary.data?.openBugs ?? 0)} delay={0.04} />
        <StatsCard
          label="In development"
          value={String(summary.data?.byStatus?.DEVELOPMENT ?? 0)}
          delay={0.08}
        />
        <StatsCard label="Live" value={String(summary.data?.byStatus?.LIVE ?? 0)} delay={0.12} />
      </div>

      {!data ? (
        <MetricCard title="Website workspace">
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No website workspace yet.
          </p>
        </MetricCard>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight">{data.name}</h2>
            <Badge variant="outline">{data.status.replaceAll('_', ' ')}</Badge>
            {data.client ? <Badge variant="secondary">{data.client.name}</Badge> : null}
            {data.project ? (
              <Link
                href={`/app/projects/${data.project.id}`}
                className="text-sm text-muted-foreground underline-offset-2 hover:underline"
              >
                {data.project.name}
              </Link>
            ) : null}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <MetricCard title="Pages">
              <ul className="divide-y divide-border">
                {(data.pages ?? []).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                    <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{p.title}</p>
                      <p className="text-[11px] text-muted-foreground">{p.path}</p>
                    </div>
                    {p.status ? <Badge variant="outline">{p.status}</Badge> : null}
                  </li>
                ))}
              </ul>
            </MetricCard>

            <MetricCard title="Sitemap">
              <ul className="space-y-2 p-3">
                {(data.sitemap ?? []).map((n) => (
                  <li key={n.id} className="flex items-start gap-2 text-sm">
                    <Map className="mt-0.5 h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="font-medium">{n.label}</p>
                      {n.children?.length ? (
                        <p className="text-xs text-muted-foreground">
                          children: {n.children.join(', ')}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </MetricCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <MetricCard title="Wireframes">
              <ul className="divide-y divide-border">
                {(data.wireframes ?? []).map((w) => (
                  <li key={w.id} className="flex items-center justify-between px-3 py-2.5 text-sm">
                    <span>{w.title}</span>
                    {w.status ? <Badge variant="outline">{w.status}</Badge> : null}
                  </li>
                ))}
              </ul>
            </MetricCard>

            <MetricCard title="UI">
              <div className="space-y-2 p-3 text-sm">
                <p>
                  <span className="text-muted-foreground">System — </span>
                  {data.ui?.designSystem || '—'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(data.ui?.components ?? []).map((c) => (
                    <Badge key={c} variant="secondary">
                      {c}
                    </Badge>
                  ))}
                </div>
              </div>
            </MetricCard>

            <MetricCard title="Development">
              <div className="space-y-2 p-3 text-sm">
                <p>{data.development?.stack || '—'}</p>
                <p className="text-muted-foreground">Progress {data.development?.progress ?? 0}%</p>
                <p className="text-xs text-muted-foreground">
                  {(data.development?.environments ?? []).join(' · ') || 'No envs'}
                </p>
              </div>
            </MetricCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <MetricCard title="QA checklist">
              <ul className="divide-y divide-border">
                {(data.qa?.checklist ?? []).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between px-3 py-2.5 text-sm"
                  >
                    <span className={item.done ? 'text-muted-foreground line-through' : ''}>
                      {item.label}
                    </span>
                    <Badge variant={item.done ? 'secondary' : 'outline'}>
                      {item.done ? 'done' : 'open'}
                    </Badge>
                  </li>
                ))}
                <li className="px-3 py-2 text-xs text-muted-foreground">
                  {qaDone}/{qaTotal} complete
                </li>
              </ul>
            </MetricCard>

            <MetricCard title="Bug tracking">
              <ul className="divide-y divide-border">
                {(bugs.data?.items ?? []).map((b) => (
                  <li key={b.id}>
                    <Link
                      href={b.href}
                      className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/60"
                    >
                      <Bug className="h-4 w-4 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{b.subject}</p>
                        <p className="text-[11px] text-muted-foreground">{b.status}</p>
                      </div>
                    </Link>
                  </li>
                ))}
                {!bugs.data?.items?.length ? (
                  <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No website bugs linked yet.
                  </li>
                ) : null}
              </ul>
            </MetricCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-4">
            <MetricCard title="Deployment">
              <div className="space-y-1 p-3 text-sm">
                <p>{data.deployment?.provider || '—'}</p>
                <p className="text-xs text-muted-foreground">{data.deployment?.pipeline}</p>
              </div>
            </MetricCard>
            <MetricCard title="Hosting">
              <div className="space-y-1 p-3 text-sm">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-muted-foreground" />
                  <span>{data.hosting?.provider || '—'}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {data.hosting?.plan}
                  {data.hosting?.region ? ` · ${data.hosting.region}` : ''}
                </p>
              </div>
            </MetricCard>
            <MetricCard title="Domain">
              <div className="space-y-1 p-3 text-sm">
                <div className="flex items-center gap-2">
                  <Globe2 className="h-4 w-4 text-muted-foreground" />
                  <span className="truncate">{data.domain?.primary || '—'}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  DNS {data.domain?.dnsStatus || '—'}
                  {data.domain?.ssl ? ' · SSL' : ''}
                </p>
              </div>
            </MetricCard>
            <MetricCard title="CMS + SEO">
              <div className="space-y-1 p-3 text-sm">
                <p>{data.cms?.provider || '—'}</p>
                <p className="text-xs text-muted-foreground">
                  {(data.cms?.collections ?? []).join(', ') || 'No collections'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {data.seo?.titleTemplate || 'SEO'}
                  {data.seo?.sitemap ? ' · sitemap' : ''}
                </p>
              </div>
            </MetricCard>
          </div>
        </>
      )}
    </div>
  );
}
