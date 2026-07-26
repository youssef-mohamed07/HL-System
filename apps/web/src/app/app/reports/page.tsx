'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, NativeSelect } from '@hl/ui';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';

type ReportMeta = {
  types: Array<{ key: string; label: string; description: string; clientScoped: boolean }>;
  cadences: Array<{ key: string; label: string; cron: string }>;
  formats: Array<{ key: string; label: string }>;
};

type GeneratedReport = {
  id: string;
  title: string;
  reportType: string;
  format: string;
  createdAt: string;
  hasFile?: boolean;
  client?: { id: string; name: string } | null;
  schedule?: { id: string; name: string } | null;
};

type Schedule = {
  id: string;
  name: string;
  reportType: string;
  cron: string;
  cadence?: string;
  enabled: boolean;
  client?: { id: string; name: string } | null;
  _count?: { reports: number };
};

function daysAgoIso(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export default function ReportsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('report:write'));
  const canExport = useAuthStore((s) => s.can('report:export') || s.can('report:write'));
  const canPickClient = useAuthStore((s) => s.can('crm:read'));
  const qc = useQueryClient();

  const [clientId, setClientId] = useState('');
  const [reportType, setReportType] = useState('CLIENT_WEEKLY');
  const [format, setFormat] = useState<'JSON' | 'PPTX' | 'CSV'>('JSON');
  const [from, setFrom] = useState(daysAgoIso(30));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [schedName, setSchedName] = useState('Weekly client delivery');
  const [schedCadence, setSchedCadence] = useState('weekly');
  const [schedType, setSchedType] = useState('CLIENT_WEEKLY');

  const meta = useQuery({
    queryKey: ['reports-meta', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<ReportMeta>('/reports/meta', { accessToken: accessToken! }),
  });

  const summaryQs = useMemo(() => {
    const p = new URLSearchParams();
    if (clientId) p.set('clientId', clientId);
    if (from) p.set('from', new Date(from).toISOString());
    if (to) p.set('to', new Date(`${to}T23:59:59.999Z`).toISOString());
    const q = p.toString();
    return q ? `?${q}` : '';
  }, [clientId, from, to]);

  const summary = useQuery({
    queryKey: ['reports-summary', summaryQs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<any>(`/reports/summary${summaryQs}`, { accessToken: accessToken! }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-mini', accessToken],
    enabled: Boolean(accessToken) && canPickClient,
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string }> }>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const generated = useQuery({
    queryKey: ['reports-generated', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<GeneratedReport[]>('/reports', { accessToken: accessToken! }),
  });

  const schedules = useQuery({
    queryKey: ['reports-schedules', accessToken],
    enabled: Boolean(accessToken) && canWrite,
    queryFn: () => apiFetch<Schedule[]>('/reports/schedules', { accessToken: accessToken! }),
  });

  const generate = useMutation({
    mutationFn: () =>
      apiFetch('/reports/generate', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          clientId: clientId || undefined,
          reportType,
          format,
          from: from ? new Date(from).toISOString() : undefined,
          to: to ? new Date(`${to}T23:59:59.999Z`).toISOString() : undefined,
        }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reports-generated'] }),
  });

  const createSchedule = useMutation({
    mutationFn: () =>
      apiFetch('/reports/schedules', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          name: schedName,
          reportType: schedType,
          clientId: clientId || undefined,
          cadence: schedCadence,
          enabled: true,
        }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reports-schedules'] }),
  });

  const runSchedule = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/reports/schedules/${id}/run`, {
        method: 'POST',
        accessToken: accessToken!,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reports-generated'] });
      qc.invalidateQueries({ queryKey: ['reports-schedules'] });
    },
  });

  const toggleSchedule = useMutation({
    mutationFn: (row: Schedule) =>
      apiFetch(`/reports/schedules/${row.id}`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ enabled: !row.enabled }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reports-schedules'] }),
  });

  const download = useMutation({
    mutationFn: async (id: string) => {
      const file = await apiFetch<{
        title: string;
        format: string;
        fileUrl: string;
        mimeType: string;
      }>(`/reports/${id}/download`, { accessToken: accessToken! });
      const a = document.createElement('a');
      a.href = file.fileUrl;
      a.download = `${file.title.replaceAll(/\s+/g, '-').toLowerCase()}.${file.format.toLowerCase()}`;
      a.click();
      return file;
    },
  });

  const s = summary.data ?? {};
  const types = meta.data?.types ?? [];
  const selectedNeedsClient =
    types.find((t) => t.key === reportType)?.clientScoped && reportType === 'CLIENT_WEEKLY';

  return (
    <div className="space-y-8">
      <PageHeader
        title="Reports"
        description="Client delivery, performance, workload, and finance snapshots — on demand or scheduled."
        actions={
          <div className="flex flex-wrap items-center gap-2">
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
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-auto"
            />
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-auto"
            />
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatsCard label="Tasks done" value={String(s.tasksDone ?? 0)} />
        <StatsCard label="Tasks open" value={String(s.tasksOpen ?? 0)} delay={0.03} />
        <StatsCard label="Overdue" value={String(s.tasksOverdue ?? 0)} delay={0.06} />
        <StatsCard label="Approvals waiting" value={String(s.approvalsWaiting ?? 0)} delay={0.09} />
        <StatsCard label="Content published" value={String(s.postsPublished ?? 0)} delay={0.12} />
        <StatsCard label="Active projects" value={String(s.projectsActive ?? 0)} delay={0.15} />
      </div>

      {s.finance ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatsCard label="Open invoices" value={String(s.finance.invoicesOpen ?? 0)} />
          <StatsCard
            label="AR open"
            value={`${s.finance.openAmount ?? 0} ${s.finance.currency ?? ''}`}
            delay={0.04}
          />
          <StatsCard
            label="Paid"
            value={`${s.finance.paidAmount ?? 0} ${s.finance.currency ?? ''}`}
            delay={0.08}
          />
        </div>
      ) : null}

      {canExport ? (
        <MetricCard title="Generate report">
          <div className="flex flex-wrap items-end gap-3 p-1">
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Type</span>
              <NativeSelect value={reportType} onChange={(e) => setReportType(e.target.value)}>
                {types.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Format</span>
              <NativeSelect
                value={format}
                onChange={(e) => setFormat(e.target.value as 'JSON' | 'PPTX' | 'CSV')}
              >
                {(meta.data?.formats ?? []).map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <Button
              onClick={() => generate.mutate()}
              disabled={
                generate.isPending || (Boolean(selectedNeedsClient) && !clientId && canPickClient)
              }
            >
              {generate.isPending ? 'Generating…' : 'Generate'}
            </Button>
          </div>
          <p className="mt-2 px-1 text-xs text-muted-foreground">
            {types.find((t) => t.key === reportType)?.description}
          </p>
        </MetricCard>
      ) : null}

      {canWrite ? (
        <MetricCard title="Schedules">
          <div className="mb-4 flex flex-wrap items-end gap-3 p-1">
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Name</span>
              <Input value={schedName} onChange={(e) => setSchedName(e.target.value)} />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Type</span>
              <NativeSelect value={schedType} onChange={(e) => setSchedType(e.target.value)}>
                {types.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Cadence</span>
              <NativeSelect value={schedCadence} onChange={(e) => setSchedCadence(e.target.value)}>
                {(meta.data?.cadences ?? []).map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <Button variant="outline" onClick={() => createSchedule.mutate()} disabled={!schedName}>
              Add schedule
            </Button>
          </div>
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border">
            {(schedules.data ?? []).map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{row.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {row.reportType} · {row.cadence ?? row.cron} ·{' '}
                    {row.client?.name ?? 'All / internal'} · {row._count?.reports ?? 0} runs
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={row.enabled ? 'secondary' : 'outline'}>
                    {row.enabled ? 'Enabled' : 'Paused'}
                  </Badge>
                  <Button size="sm" variant="outline" onClick={() => toggleSchedule.mutate(row)}>
                    {row.enabled ? 'Pause' : 'Enable'}
                  </Button>
                  <Button size="sm" onClick={() => runSchedule.mutate(row.id)}>
                    Run now
                  </Button>
                </div>
              </div>
            ))}
            {!schedules.data?.length ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                No schedules yet.
              </p>
            ) : null}
          </div>
        </MetricCard>
      ) : null}

      {!canPickClient && (s.workloadMinutesByUser?.length ?? 0) === 0 ? null : null}
      {Array.isArray(s.workloadMinutesByUser) && s.workloadMinutesByUser.length > 0 ? (
        <MetricCard title="Workload (minutes)">
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border">
            {s.workloadMinutesByUser.slice(0, 8).map((w: any) => (
              <div key={w.userId} className="flex items-center justify-between px-4 py-3 text-sm">
                <span>
                  {w.user ? `${w.user.firstName} ${w.user.lastName}` : w.userId.slice(0, 8)}
                </span>
                <Badge variant="outline">{w.minutes}m</Badge>
              </div>
            ))}
          </div>
        </MetricCard>
      ) : null}

      <div className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Generated
        </h2>
        <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border">
          {(generated.data ?? []).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{r.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {r.reportType} · {r.client?.name ?? 'Internal'} ·{' '}
                  {r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}
                  {r.schedule ? ` · ${r.schedule.name}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{r.format}</Badge>
                <Button size="sm" variant="outline" onClick={() => download.mutate(r.id)}>
                  Download
                </Button>
              </div>
            </div>
          ))}
          {!generated.data?.length ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">No reports yet.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
