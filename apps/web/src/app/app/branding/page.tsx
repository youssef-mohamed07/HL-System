'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, NativeSelect } from '@hl/ui';
import { CheckSquare, ClipboardCheck, MessageSquare, Palette, Type } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';

type BrandKit = {
  id: string;
  name: string;
  status: string;
  colors: Array<{ name?: string; hex?: string; usage?: string }>;
  typography: Array<{ family?: string; role?: string; weights?: string; notes?: string }>;
  guidelines: {
    voice?: string;
    do?: string[];
    dont?: string[];
    usageNotes?: string;
  };
  checklist: Array<{ id: string; label: string; category?: string; done?: boolean }>;
  checklistProgress?: { done: number; total: number };
  notes?: string | null;
  client?: { id: string; name: string } | null;
};

type AssetRow = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  folder?: { key: string; name: string } | null;
  href: string;
};

export default function BrandingStudioPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('file:write'));
  const canPickClient = useAuthStore((s) => s.can('crm:read'));
  const qc = useQueryClient();
  const [clientId, setClientId] = useState('');
  const [folderKey, setFolderKey] = useState('');
  const [kitId, setKitId] = useState('');

  const meta = useQuery({
    queryKey: ['branding-meta', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{
        assetFolders: Array<{ key: string; label: string }>;
        statuses: string[];
      }>('/branding/meta', { accessToken: accessToken! }),
  });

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
    queryKey: ['branding-summary', qs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{ total: number; assets: number; byStatus: Record<string, number> }>(
        `/branding/summary${qs ? `?${qs}` : ''}`,
        { accessToken: accessToken! },
      ),
  });

  const kits = useQuery({
    queryKey: ['branding-kits', qs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{ items: BrandKit[] }>(`/branding/kits${qs ? `?${qs}` : ''}`, {
        accessToken: accessToken!,
      }),
  });

  const activeKitId = kitId || kits.data?.items?.[0]?.id || '';

  const kit = useQuery({
    queryKey: ['branding-kit', activeKitId, accessToken],
    enabled: Boolean(accessToken) && Boolean(activeKitId),
    queryFn: () =>
      apiFetch<BrandKit>(`/branding/kits/${activeKitId}`, { accessToken: accessToken! }),
  });

  const assetsQs = useMemo(() => {
    const p = new URLSearchParams();
    if (clientId) p.set('clientId', clientId);
    if (folderKey) p.set('folderKey', folderKey);
    return p.toString();
  }, [clientId, folderKey]);

  const assets = useQuery({
    queryKey: ['branding-assets', assetsQs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{ items: AssetRow[] }>(`/branding/assets${assetsQs ? `?${assetsQs}` : ''}`, {
        accessToken: accessToken!,
      }),
  });

  const approvals = useQuery({
    queryKey: ['branding-approvals', qs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{
        items: Array<{ id: string; title: string; approvalStage: string; href: string }>;
      }>(`/branding/approvals${qs ? `?${qs}` : ''}`, { accessToken: accessToken! }),
  });

  const annotations = useQuery({
    queryKey: ['branding-annotations', qs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          kind: string;
          body: string;
          deliverable?: { title: string } | null;
        }>;
      }>(`/branding/annotations${qs ? `?${qs}` : ''}`, { accessToken: accessToken! }),
  });

  const toggle = useMutation({
    mutationFn: (itemId: string) =>
      apiFetch(`/branding/kits/${activeKitId}/checklist`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ itemId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['branding-kit'] });
      qc.invalidateQueries({ queryKey: ['branding-kits'] });
      qc.invalidateQueries({ queryKey: ['branding-summary'] });
    },
  });

  const submitReview = useMutation({
    mutationFn: () =>
      apiFetch(`/branding/kits/${activeKitId}/submit-review`, {
        method: 'POST',
        accessToken: accessToken!,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['branding-kit'] });
      qc.invalidateQueries({ queryKey: ['branding-kits'] });
      qc.invalidateQueries({ queryKey: ['branding-summary'] });
    },
  });

  const data = kit.data;
  const progress = data?.checklistProgress;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Branding Studio"
        description="Brand assets, packaging, print, guidelines, palette, type, approvals, and checklist."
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
            <NativeSelect value={activeKitId} onChange={(e) => setKitId(e.target.value)}>
              {(kits.data?.items ?? []).map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                  {k.client ? ` · ${k.client.name}` : ''}
                </option>
              ))}
            </NativeSelect>
            {canWrite && activeKitId ? (
              <Button
                variant="outline"
                disabled={submitReview.isPending || data?.status === 'IN_REVIEW'}
                onClick={() => submitReview.mutate()}
              >
                Submit for review
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href="/app/files">Open files</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Kits" value={String(summary.data?.total ?? 0)} />
        <StatsCard label="Brand files" value={String(summary.data?.assets ?? 0)} delay={0.04} />
        <StatsCard
          label="In review"
          value={String(summary.data?.byStatus?.IN_REVIEW ?? 0)}
          delay={0.08}
        />
        <StatsCard
          label="Checklist"
          value={progress ? `${progress.done}/${progress.total}` : '—'}
          delay={0.12}
        />
      </div>

      {!data ? (
        <MetricCard title="Brand kit">
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No brand kit yet. Seed data creates a Primary kit for Northwind.
          </p>
        </MetricCard>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight">{data.name}</h2>
            <Badge variant="outline">{data.status.replaceAll('_', ' ')}</Badge>
            {data.client ? <Badge variant="secondary">{data.client.name}</Badge> : null}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <MetricCard title="Color palette">
              <ul className="space-y-2 p-3">
                {(data.colors ?? []).map((c, i) => (
                  <li key={`${c.hex}-${i}`} className="flex items-center gap-3">
                    <span
                      className="h-8 w-8 rounded-lg border border-border"
                      style={{ background: c.hex || '#ccc' }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{c.name || 'Color'}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.hex}
                        {c.usage ? ` · ${c.usage}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
                {!data.colors?.length ? (
                  <li className="py-6 text-center text-sm text-muted-foreground">No colors yet.</li>
                ) : null}
              </ul>
            </MetricCard>

            <MetricCard title="Typography">
              <ul className="space-y-3 p-3">
                {(data.typography ?? []).map((t, i) => (
                  <li key={`${t.family}-${i}`} className="rounded-xl bg-muted/50 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Type className="h-3.5 w-3.5 text-muted-foreground" />
                      <p className="text-sm font-medium">{t.family}</p>
                      {t.role ? <Badge variant="outline">{t.role}</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t.weights ? `Weights ${t.weights}` : ''}
                      {t.notes ? ` · ${t.notes}` : ''}
                    </p>
                  </li>
                ))}
                {!data.typography?.length ? (
                  <li className="py-6 text-center text-sm text-muted-foreground">No type set.</li>
                ) : null}
              </ul>
            </MetricCard>
          </div>

          <MetricCard title="Brand guidelines">
            <div className="space-y-3 p-4 text-sm">
              {data.guidelines?.voice ? (
                <p>
                  <span className="font-medium">Voice — </span>
                  {data.guidelines.voice}
                </p>
              ) : null}
              {data.guidelines?.usageNotes ? (
                <p className="text-muted-foreground">{data.guidelines.usageNotes}</p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Do
                  </p>
                  <ul className="list-inside list-disc space-y-1">
                    {(data.guidelines?.do ?? []).map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Don&apos;t
                  </p>
                  <ul className="list-inside list-disc space-y-1">
                    {(data.guidelines?.dont ?? []).map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </MetricCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <MetricCard title="Checklist">
              <ul className="divide-y divide-border">
                {(data.checklist ?? []).map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-3 py-2.5">
                    <button
                      type="button"
                      disabled={!canWrite || toggle.isPending}
                      onClick={() => toggle.mutate(item.id)}
                      className="flex h-5 w-5 items-center justify-center rounded border border-border"
                      aria-label={item.label}
                    >
                      {item.done ? <CheckSquare className="h-4 w-4" /> : null}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm ${item.done ? 'text-muted-foreground line-through' : ''}`}
                      >
                        {item.label}
                      </p>
                      {item.category ? (
                        <p className="text-[11px] text-muted-foreground">{item.category}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </MetricCard>

            <MetricCard
              title="Brand assets"
              action={
                <NativeSelect value={folderKey} onChange={(e) => setFolderKey(e.target.value)}>
                  <option value="">All folders</option>
                  {(meta.data?.assetFolders ?? []).map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </NativeSelect>
              }
            >
              <ul className="divide-y divide-border">
                {(assets.data?.items ?? []).map((f) => (
                  <li key={f.id}>
                    <Link
                      href={f.href}
                      className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/60"
                    >
                      <Palette className="h-4 w-4 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{f.fileName}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {f.folder?.name ?? 'File'} · {(f.sizeBytes / 1024).toFixed(0)} KB
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
                {!assets.data?.items?.length ? (
                  <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No branding files yet.
                  </li>
                ) : null}
              </ul>
            </MetricCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <MetricCard title="Approvals">
              <ul className="divide-y divide-border">
                {(approvals.data?.items ?? []).map((a) => (
                  <li key={a.id}>
                    <Link
                      href={a.href}
                      className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/60"
                    >
                      <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {a.approvalStage.replaceAll('_', ' ')}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
                {!approvals.data?.items?.length ? (
                  <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No branding approvals in flight.
                  </li>
                ) : null}
              </ul>
            </MetricCard>

            <MetricCard title="Annotations">
              <ul className="divide-y divide-border">
                {(annotations.data?.items ?? []).map((a) => (
                  <li key={a.id} className="flex gap-3 px-3 py-2.5">
                    <MessageSquare className="mt-0.5 h-4 w-4 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="text-sm">{a.body}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {a.kind}
                        {a.deliverable?.title ? ` · ${a.deliverable.title}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
                {!annotations.data?.items?.length ? (
                  <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No annotations yet.
                  </li>
                ) : null}
              </ul>
            </MetricCard>
          </div>
        </>
      )}
    </div>
  );
}
