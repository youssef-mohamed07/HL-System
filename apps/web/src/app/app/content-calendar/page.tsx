'use client';

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, NativeSelect, Textarea, cn } from '@hl/ui';
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  GripVertical,
  LayoutList,
  Link2,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { StatsCard } from '@/components/os/stats-card';

type Post = {
  id: string;
  title: string;
  platform: string;
  status: string;
  campaign?: string | null;
  caption?: string | null;
  hashtags?: string | null;
  scheduledAt?: string | null;
  project?: { id: string; name: string; client?: { name: string } };
};

type SocialAccount = {
  provider: string;
  label: string;
  status: string;
  connectedAt?: string | null;
  platforms: string[];
};

type StudioMeta = {
  platforms: Array<{ key: string; label: string }>;
  accounts: SocialAccount[];
  pipeline: Array<{ key: string; label: string }>;
  exports: string[];
};

type ViewMode = 'month' | 'week' | 'pipeline' | 'list';
type PipelineStatus = (typeof PIPELINE)[number];

const PIPELINE = ['IDEA', 'DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED'] as const;

const STAGE_META: Record<PipelineStatus, { label: string; tone: string; tip: string }> = {
  IDEA: { label: 'Idea', tone: '#64748B', tip: 'Capture concepts' },
  DRAFT: { label: 'Draft', tone: '#0EA5E9', tip: 'Writing & assets' },
  IN_REVIEW: { label: 'In review', tone: '#8B5CF6', tip: 'Needs approval' },
  APPROVED: { label: 'Approved', tone: '#059669', tip: 'Ready to schedule' },
  SCHEDULED: { label: 'Scheduled', tone: '#F59E0B', tip: 'Queued to post' },
  PUBLISHED: { label: 'Published', tone: '#2563EB', tip: 'Live' },
};

const PLATFORM_TONE: Record<string, string> = {
  INSTAGRAM: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
  FACEBOOK: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  TIKTOK: 'bg-zinc-500/15 text-zinc-800 dark:text-zinc-200',
  LINKEDIN: 'bg-sky-500/15 text-sky-800 dark:text-sky-300',
  TWITTER: 'bg-slate-500/15 text-slate-700 dark:text-slate-200',
  X: 'bg-slate-500/15 text-slate-700 dark:text-slate-200',
  THREADS: 'bg-neutral-500/15 text-neutral-800 dark:text-neutral-200',
};

function startOfWeek(d: Date) {
  const x = new Date(d);
  const day = x.getDay();
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function platformClass(platform: string) {
  return PLATFORM_TONE[platform] ?? 'bg-muted text-muted-foreground';
}

export default function SocialMediaStudioPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('content:write'));
  const canExport = useAuthStore((s) => s.can('content:export'));
  const canApprove = useAuthStore((s) => s.can('content:approve'));
  const qc = useQueryClient();

  const [view, setView] = useState<ViewMode>('pipeline');
  const [cursor, setCursor] = useState(() => new Date());
  const [platform, setPlatform] = useState('');
  const [campaign, setCampaign] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('#highlevel');
  const [newPlatform, setNewPlatform] = useState('');
  const [projectId, setProjectId] = useState('');
  const [dragPostId, setDragPostId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);
  const [dragOverDay, setDragOverDay] = useState<string | null>(null);
  const dragPostIdRef = useRef<string | null>(null);
  const dragFromStatusRef = useRef<string | null>(null);
  const dragOverStatusRef = useRef<string | null>(null);
  const clearDragTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const meta = useQuery({
    queryKey: ['content-studio-meta', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<StudioMeta>('/content/studio/meta', { accessToken: accessToken! }),
  });

  const connectedPlatforms = meta.data?.platforms ?? [];

  useEffect(() => {
    if (!connectedPlatforms.length) {
      setNewPlatform('');
      return;
    }
    if (!connectedPlatforms.some((p) => p.key === newPlatform)) {
      setNewPlatform(connectedPlatforms[0]!.key);
    }
  }, [connectedPlatforms, newPlatform]);

  const toggleAccount = useMutation({
    mutationFn: ({ provider, connect }: { provider: string; connect: boolean }) =>
      apiFetch(`/content/studio/accounts/${provider}/${connect ? 'connect' : 'disconnect'}`, {
        method: 'POST',
        accessToken: accessToken!,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['content-studio-meta'] });
      void qc.invalidateQueries({ queryKey: ['integrations'] });
    },
  });

  const range = useMemo(() => {
    if (view === 'week') {
      const from = startOfWeek(cursor);
      const to = new Date(from);
      to.setDate(from.getDate() + 6);
      to.setHours(23, 59, 59, 999);
      return { from: from.toISOString(), to: to.toISOString() };
    }
    const from = startOfMonth(cursor);
    const to = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59, 999);
    return { from: from.toISOString(), to: to.toISOString() };
  }, [cursor, view]);

  const calendar = useQuery({
    queryKey: ['content-calendar', accessToken, platform, campaign, range.from, range.to],
    enabled: Boolean(accessToken) && (view === 'month' || view === 'week' || view === 'list'),
    queryFn: () => {
      const q = new URLSearchParams({ from: range.from, to: range.to });
      if (platform) q.set('platform', platform);
      if (campaign) q.set('campaign', campaign);
      return apiFetch<Post[]>(`/content/calendar?${q}`, { accessToken: accessToken! });
    },
  });

  const pipeline = useQuery({
    queryKey: ['content-pipeline', accessToken, platform, campaign],
    enabled: Boolean(accessToken) && view === 'pipeline',
    queryFn: () => {
      const q = new URLSearchParams();
      if (platform) q.set('platform', platform);
      if (campaign) q.set('campaign', campaign);
      return apiFetch<{
        columns: Record<string, Post[]>;
        counts: Record<string, number>;
      }>(`/content/pipeline?${q}`, { accessToken: accessToken! });
    },
  });

  const projects = useQuery({
    queryKey: ['projects-mini', accessToken],
    enabled: Boolean(accessToken && canWrite),
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/projects?limit=50', {
        accessToken: accessToken!,
      }),
  });

  const totals = useMemo(() => {
    const counts = pipeline.data?.counts ?? {};
    const total = PIPELINE.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
    return {
      total,
      inReview: counts.IN_REVIEW ?? 0,
      scheduled: counts.SCHEDULED ?? 0,
      published: counts.PUBLISHED ?? 0,
    };
  }, [pipeline.data?.counts]);

  const moveStatus = useMutation({
    mutationFn: (p: { id: string; status: string }) =>
      apiFetch(`/content/${p.id}/status`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ status: p.status }),
      }),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ['content-pipeline'] });
      const key = ['content-pipeline', accessToken, platform, campaign] as const;
      const prev = qc.getQueryData<{
        columns: Record<string, Post[]>;
        counts: Record<string, number>;
      }>(key);
      if (prev) {
        const columns: Record<string, Post[]> = {};
        let moved: Post | null = null;
        for (const stage of PIPELINE) {
          columns[stage] = [];
          for (const post of prev.columns[stage] ?? []) {
            if (post.id === id) moved = post;
            else columns[stage]!.push(post);
          }
        }
        if (moved && (PIPELINE as readonly string[]).includes(status)) {
          columns[status] = [{ ...moved, status }, ...(columns[status] ?? [])];
        }
        const counts = Object.fromEntries(PIPELINE.map((s) => [s, columns[s]?.length ?? 0]));
        qc.setQueryData(key, { columns, counts });
      }
      return { prev, key };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
    },
    onSettled: () => {
      // Soft refresh — avoid thrashing the board right after optimistic move.
      setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ['content-pipeline'] });
        void qc.invalidateQueries({ queryKey: ['content-calendar'] });
      }, 250);
    },
  });

  const reschedule = useMutation({
    mutationFn: (p: { id: string; scheduledAt: string }) =>
      apiFetch(`/content/${p.id}/schedule`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ scheduledAt: p.scheduledAt }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['content-calendar'] });
      void qc.invalidateQueries({ queryKey: ['content-pipeline'] });
    },
  });

  const create = useMutation({
    mutationFn: () =>
      apiFetch('/content/studio/posts', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          projectId,
          title,
          caption,
          hashtags,
          campaign: campaign || 'General',
          platform: newPlatform,
          status: 'IDEA',
        }),
      }),
    onSuccess: () => {
      setTitle('');
      setCaption('');
      void qc.invalidateQueries({ queryKey: ['content-pipeline'] });
      void qc.invalidateQueries({ queryKey: ['content-calendar'] });
    },
  });

  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'CHANGES_REQUESTED' }) =>
      apiFetch(`/approvals/social-posts/${id}/decide`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ decision }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['content-pipeline'] });
      void qc.invalidateQueries({ queryKey: ['content-calendar'] });
    },
  });

  const exportData = useMutation({
    mutationFn: (format: string) =>
      apiFetch<Record<string, unknown>>(`/content/export?format=${format}`, {
        accessToken: accessToken!,
      }),
    onSuccess: (data, format) => {
      const content =
        typeof data.content === 'string' ? data.content : JSON.stringify(data, null, 2);
      const mime = format === 'csv' || format === 'excel' ? 'text/csv' : 'application/json';
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        format === 'csv' || format === 'excel'
          ? 'social-studio.csv'
          : format === 'pdf'
            ? 'social-studio.pdf.json'
            : 'social-studio.json';
      a.click();
    },
  });

  const days = useMemo(() => {
    if (view === 'week') {
      const start = startOfWeek(cursor);
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return d;
      });
    }
    const start = startOfMonth(cursor);
    const pad = start.getDay();
    const total = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const cells: Date[] = [];
    for (let i = 0; i < pad; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() - (pad - i));
      cells.push(d);
    }
    for (let i = 1; i <= total; i++)
      cells.push(new Date(cursor.getFullYear(), cursor.getMonth(), i));
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1]!;
      cells.push(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1));
    }
    return cells;
  }, [cursor, view]);

  const postsByDay = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const p of calendar.data ?? []) {
      const when = p.scheduledAt ? new Date(p.scheduledAt) : null;
      if (!when) continue;
      const key = dayKey(when);
      map.set(key, [...(map.get(key) ?? []), p]);
    }
    return map;
  }, [calendar.data]);

  function clearDrag() {
    if (clearDragTimer.current) {
      window.clearTimeout(clearDragTimer.current);
      clearDragTimer.current = null;
    }
    dragPostIdRef.current = null;
    dragFromStatusRef.current = null;
    dragOverStatusRef.current = null;
    setDragPostId(null);
    setDragOverStatus(null);
    setDragOverDay(null);
  }

  function beginDrag(e: DragEvent, id: string, fromStatus?: string) {
    if (!canWrite) {
      e.preventDefault();
      return;
    }
    if (clearDragTimer.current) {
      window.clearTimeout(clearDragTimer.current);
      clearDragTimer.current = null;
    }
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.setData('text/post-id', id);
    e.dataTransfer.effectAllowed = 'move';
    // Hide the default ghost when dragging from the grip only.
    try {
      const card = (e.currentTarget as HTMLElement).closest('[data-post-card]');
      if (card instanceof HTMLElement) {
        e.dataTransfer.setDragImage(card, 24, 24);
      }
    } catch {
      /* ignore */
    }
    dragPostIdRef.current = id;
    dragFromStatusRef.current = fromStatus ?? null;
    setDragPostId(id);
  }

  function endDrag() {
    // dragend often fires before drop — keep refs alive briefly.
    clearDragTimer.current = setTimeout(() => clearDrag(), 80);
  }

  function resolveDragId(e: DragEvent) {
    return (
      e.dataTransfer.getData('text/plain') ||
      e.dataTransfer.getData('text/post-id') ||
      dragPostIdRef.current ||
      dragPostId
    );
  }

  function setDropStatus(status: string | null) {
    if (dragOverStatusRef.current === status) return;
    dragOverStatusRef.current = status;
    setDragOverStatus(status);
  }

  function dropOnStatus(e: DragEvent, status: string) {
    e.preventDefault();
    e.stopPropagation();
    if (!canWrite) return;
    const id = resolveDragId(e);
    const from = dragFromStatusRef.current;
    clearDrag();
    if (!id) return;
    if (from === status) return;
    moveStatus.mutate({ id, status });
  }

  function PostCard({
    post,
    status,
    compact = false,
  }: {
    post: Post;
    status?: string;
    compact?: boolean;
  }) {
    const dragging = dragPostId === post.id;
    const stage = status ?? post.status;
    return (
      <article
        data-post-card
        className={cn(
          'group rounded-xl border border-border/80 bg-card p-3 shadow-sm transition-shadow',
          dragging && 'opacity-35 ring-2 ring-primary/40',
          !dragging && !compact && 'hover:shadow-md',
          compact && 'p-2',
          dragPostId && !dragging && 'pointer-events-none',
        )}
      >
        <div className="flex items-start gap-2">
          {canWrite && !compact ? (
            <span
              draggable
              onDragStart={(e) => beginDrag(e, post.id, stage)}
              onDragEnd={endDrag}
              className="mt-0.5 cursor-grab touch-none rounded p-0.5 text-muted-foreground/80 hover:bg-muted hover:text-foreground active:cursor-grabbing"
              aria-label="Drag to move"
              title="Drag to another stage"
            >
              <GripVertical className="h-4 w-4" />
            </span>
          ) : null}
          <div className="min-w-0 flex-1">
            <p
              className={cn(
                'font-semibold leading-snug text-foreground',
                compact ? 'text-xs' : 'text-sm',
              )}
            >
              {post.title}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                  platformClass(post.platform),
                )}
              >
                {post.platform.replaceAll('_', ' ')}
              </span>
              {post.campaign ? (
                <span className="truncate text-[11px] text-muted-foreground">{post.campaign}</span>
              ) : null}
            </div>
            {!compact && post.project?.client?.name ? (
              <p className="mt-1 truncate text-[11px] text-muted-foreground">
                {post.project.client.name}
                {post.project.name ? ` · ${post.project.name}` : ''}
              </p>
            ) : null}
            {!compact && post.scheduledAt ? (
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Clock3 className="h-3 w-3" />
                {new Date(post.scheduledAt).toLocaleString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            ) : null}
          </div>
        </div>

        {canApprove && stage === 'IN_REVIEW' && !compact ? (
          <div className="mt-3 flex gap-1.5 border-t border-border/60 pt-2.5">
            <Button
              size="sm"
              className="h-7 flex-1"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ id: post.id, decision: 'APPROVED' })}
            >
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 flex-1"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ id: post.id, decision: 'CHANGES_REQUESTED' })}
            >
              Changes
            </Button>
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Delivery"
        title="Social Media Studio"
        description="Pipeline, calendars, campaigns, and exports — drag posts by the grip handle between stages or onto calendar days."
        actions={
          canExport ? (
            <div className="flex flex-wrap gap-2">
              {['json', 'csv', 'excel', 'pdf'].map((f) => (
                <Button key={f} size="sm" variant="outline" onClick={() => exportData.mutate(f)}>
                  Export {f.toUpperCase()}
                </Button>
              ))}
            </div>
          ) : null
        }
      />

      {view === 'pipeline' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatsCard label="All posts" value={totals.total} icon={LayoutList} />
          <StatsCard label="In review" value={totals.inReview} icon={Sparkles} delay={0.04} />
          <StatsCard label="Scheduled" value={totals.scheduled} icon={CalendarDays} delay={0.08} />
          <StatsCard label="Published" value={totals.published} icon={Send} delay={0.12} />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-card/60 p-2">
        {(['pipeline', 'month', 'week', 'list'] as ViewMode[]).map((v) => (
          <Button
            key={v}
            size="sm"
            variant={view === v ? 'default' : 'ghost'}
            onClick={() => setView(v)}
          >
            {v === 'pipeline'
              ? 'Pipeline'
              : v === 'month'
                ? 'Month'
                : v === 'week'
                  ? 'Week'
                  : 'List'}
          </Button>
        ))}
        <div className="mx-1 hidden h-6 w-px bg-border sm:block" />
        <NativeSelect
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          className="h-9 w-auto min-w-[150px]"
        >
          <option value="">All platforms</option>
          {(meta.data?.platforms ?? []).map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </NativeSelect>
        <Input
          value={campaign}
          onChange={(e) => setCampaign(e.target.value)}
          placeholder="Campaign filter"
          className="h-9 w-44"
        />
        {(view === 'month' || view === 'week') && (
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setCursor((c) => {
                  const n = new Date(c);
                  if (view === 'week') n.setDate(n.getDate() - 7);
                  else n.setMonth(n.getMonth() - 1);
                  return n;
                })
              }
            >
              Prev
            </Button>
            <span className="min-w-[9rem] text-center text-sm font-medium text-foreground">
              {cursor.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setCursor((c) => {
                  const n = new Date(c);
                  if (view === 'week') n.setDate(n.getDate() + 7);
                  else n.setMonth(n.getMonth() + 1);
                  return n;
                })
              }
            >
              Next
            </Button>
          </>
        )}
      </div>

      <div className="max-w-3xl rounded-2xl border border-border/70 bg-card/70 p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <Link2 className="h-4 w-4 text-primary" />
          <div>
            <p className="text-sm font-semibold">Linked accounts</p>
            <p className="text-xs text-muted-foreground">
              Connect the networks you post to — platforms in filters and quick add come from these
              links.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(meta.data?.accounts ?? []).map((account) => {
            const connected = account.status === 'CONNECTED';
            return (
              <div
                key={account.provider}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-3 py-2',
                  connected
                    ? 'border-primary/30 bg-primary/5'
                    : 'border-border/70 bg-background/50',
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-tight">{account.label}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {connected ? 'Connected' : 'Not connected'}
                  </p>
                </div>
                {canWrite ? (
                  <Button
                    size="sm"
                    variant={connected ? 'ghost' : 'default'}
                    className="h-8 shrink-0"
                    disabled={toggleAccount.isPending}
                    onClick={() =>
                      toggleAccount.mutate({
                        provider: account.provider,
                        connect: !connected,
                      })
                    }
                  >
                    {connected ? 'Disconnect' : 'Connect'}
                  </Button>
                ) : (
                  <Badge variant={connected ? 'default' : 'outline'}>{account.status}</Badge>
                )}
              </div>
            );
          })}
          {meta.isLoading ? (
            <p className="text-xs text-muted-foreground">Loading accounts…</p>
          ) : null}
        </div>
      </div>

      {canWrite ? (
        <div className="max-w-xl rounded-2xl border border-border/70 bg-card/70 p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Plus className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">Quick add idea</p>
          </div>
          {!connectedPlatforms.length ? (
            <p className="text-sm text-muted-foreground">
              Connect at least one account above to choose a platform and add ideas.
            </p>
          ) : (
            <div className="space-y-2.5">
              <NativeSelect
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="h-9 w-full"
              >
                <option value="">Select project</option>
                {(projects.data?.items ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
              <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Post title"
                  className="h-9"
                />
                <NativeSelect
                  value={newPlatform}
                  onChange={(e) => setNewPlatform(e.target.value)}
                  className="h-9"
                >
                  {connectedPlatforms.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <Textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Caption (optional)"
                rows={2}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={hashtags}
                  onChange={(e) => setHashtags(e.target.value)}
                  placeholder="Hashtags"
                  className="h-9 min-w-0 flex-1"
                />
                <Button
                  size="sm"
                  className="h-9 shrink-0"
                  disabled={!projectId || !title.trim() || !newPlatform || create.isPending}
                  onClick={() => create.mutate()}
                >
                  Add idea
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {view === 'pipeline' ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {PIPELINE.map((status) => {
            const posts = pipeline.data?.columns?.[status] ?? [];
            const metaStage = STAGE_META[status];
            const isDrop = dragOverStatus === status && Boolean(dragPostId);
            return (
              <section
                key={status}
                aria-label={`${metaStage.label} column`}
                onDragEnter={(e) => {
                  if (!canWrite || !dragPostIdRef.current) return;
                  e.preventDefault();
                  setDropStatus(status);
                }}
                onDragOver={(e) => {
                  if (!canWrite || !dragPostIdRef.current) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  setDropStatus(status);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDropStatus(null);
                  }
                }}
                onDrop={(e) => dropOnStatus(e, status)}
                className={cn(
                  'flex min-w-0 flex-col rounded-2xl border bg-muted/35 transition-colors',
                  isDrop
                    ? 'border-primary bg-primary/5 shadow-[0_0_0_2px_hsl(var(--primary)/0.25)]'
                    : 'border-border/70',
                )}
              >
                <header className="space-y-1 border-b border-border/60 px-3 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: metaStage.tone }}
                      />
                      <h2 className="truncate text-sm font-semibold">{metaStage.label}</h2>
                    </div>
                    <Badge variant="secondary" className="tabular-nums">
                      {posts.length}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{metaStage.tip}</p>
                </header>

                <div
                  className="flex min-h-[22rem] flex-1 flex-col gap-2.5 p-2.5"
                  onDragOver={(e) => {
                    if (!canWrite || !dragPostIdRef.current) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    setDropStatus(status);
                  }}
                  onDrop={(e) => dropOnStatus(e, status)}
                >
                  {posts.length === 0 ? (
                    <div
                      className={cn(
                        'flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-3 py-10 text-center',
                        isDrop
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border/70 text-muted-foreground',
                      )}
                    >
                      <p className="text-xs font-medium">
                        {isDrop ? 'Drop post here' : 'Empty stage'}
                      </p>
                      <p className="mt-1 text-[11px] opacity-80">
                        {canWrite ? 'Drag a card into this column' : 'Read only'}
                      </p>
                    </div>
                  ) : (
                    posts.map((p) => <PostCard key={p.id} post={p} status={status} />)
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : null}

      {(view === 'month' || view === 'week') && (
        <div className="rounded-2xl border border-border/70 bg-card/50 p-3">
          <div className="mb-2 grid grid-cols-7 gap-1">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div
                key={d}
                className="px-1 py-1 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const key = dayKey(d);
              const inMonth = d.getMonth() === cursor.getMonth() || view === 'week';
              const items = postsByDay.get(key) ?? [];
              const isTarget = dragOverDay === key && Boolean(dragPostId);
              const today = sameDay(d, new Date());
              return (
                <div
                  key={key + String(inMonth)}
                  className={cn(
                    'min-h-[108px] rounded-xl border p-1.5 transition-colors',
                    inMonth ? 'bg-background' : 'bg-muted/30 text-muted-foreground',
                    today && 'border-primary/60',
                    isTarget && 'border-primary bg-primary/5 ring-2 ring-primary/20',
                  )}
                  onDragOver={(e) => {
                    if (!canWrite || !dragPostIdRef.current) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    setDragOverDay(key);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDragOverDay((k) => (k === key ? null : k));
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const id = resolveDragId(e);
                    clearDrag();
                    if (!id || !canWrite) return;
                    const at = new Date(d);
                    at.setHours(10, 0, 0, 0);
                    reschedule.mutate({ id, scheduledAt: at.toISOString() });
                  }}
                >
                  <p className={cn('text-[11px] font-semibold', today && 'text-primary')}>
                    {d.getDate()}
                  </p>
                  <div className="mt-1 space-y-1">
                    {items.slice(0, view === 'week' ? 6 : 3).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-1 rounded-md bg-muted/70 px-1 py-1 text-[10px] font-medium"
                      >
                        {canWrite ? (
                          <span
                            draggable
                            onDragStart={(e) => beginDrag(e, p.id, p.status)}
                            onDragEnd={endDrag}
                            className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
                            aria-label="Drag"
                          >
                            <GripVertical className="h-3 w-3" />
                          </span>
                        ) : null}
                        <span className="min-w-0 flex-1 truncate" title={p.title}>
                          <span
                            className={cn(
                              'mr-1 rounded px-1 py-px text-[9px]',
                              platformClass(p.platform),
                            )}
                          >
                            {p.platform.slice(0, 2)}
                          </span>
                          {p.title}
                        </span>
                      </div>
                    ))}
                    {items.length > (view === 'week' ? 6 : 3) ? (
                      <p className="text-[10px] text-muted-foreground">
                        +{items.length - (view === 'week' ? 6 : 3)} more
                      </p>
                    ) : null}
                    {isTarget && !items.length ? (
                      <p className="pt-4 text-center text-[10px] font-medium text-primary">
                        Drop to schedule
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === 'list' ? (
        <div className="space-y-2">
          {(calendar.data ?? []).map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3"
            >
              <div className="min-w-0">
                <p className="font-semibold">{p.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {p.platform} · {p.campaign || '—'} · {p.project?.client?.name ?? '—'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{p.status.replaceAll('_', ' ')}</Badge>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  {p.scheduledAt ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {new Date(p.scheduledAt).toLocaleString()}
                    </>
                  ) : (
                    'Unscheduled'
                  )}
                </span>
              </div>
            </div>
          ))}
          {(calendar.data ?? []).length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No posts in this range.
            </p>
          ) : null}
        </div>
      ) : null}

      {dragPostId && canWrite ? (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-border bg-background/95 px-4 py-2 text-xs font-medium shadow-lg backdrop-blur">
          {view === 'pipeline'
            ? 'Drag from the ⋮⋮ handle — drop on a stage'
            : 'Drag from the handle — drop on a day'}
        </div>
      ) : null}
    </div>
  );
}
