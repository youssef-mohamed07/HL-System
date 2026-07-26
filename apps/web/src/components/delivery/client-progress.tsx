'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button } from '@hl/ui';
import {
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  FolderKanban,
  MessageCircle,
  Package,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';
import { ReviewPanel } from '@/components/delivery/review-panel';

type ProjectRow = {
  id: string;
  name: string;
  status: string;
  description?: string | null;
  dueDate?: string | null;
  client?: { name: string } | null;
  _count?: { tasks: number; deliverables: number };
};

type DeliverableRow = {
  id: string;
  name: string;
  status: string;
  kind?: string;
  submittedAt?: string | null;
  updatedAt?: string;
  createdAt?: string;
  project?: { id: string; name: string; client?: { name: string } };
};

type TaskRow = {
  id: string;
  name: string;
  status: string;
  dueDate?: string | null;
  project?: { id: string; name: string };
};

function statusLabel(status: string) {
  return status.replaceAll('_', ' ');
}

function formatDate(iso?: string | null) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return null;
  }
}

export function ClientProgressView({ projectId }: { projectId?: string | null }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [activeProject, setActiveProject] = useState<string | null>(projectId ?? null);

  const projects = useQuery({
    queryKey: ['client-projects', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<ProjectRow>>('/projects?limit=100', { accessToken: accessToken! }),
  });

  const deliverables = useQuery({
    queryKey: ['client-deliverables', accessToken, activeProject],
    enabled: Boolean(accessToken),
    queryFn: () => {
      const q = new URLSearchParams({ limit: '100' });
      if (activeProject) q.set('projectId', activeProject);
      return apiFetch<Paginated<DeliverableRow>>(`/deliverables?${q}`, {
        accessToken: accessToken!,
      });
    },
  });

  const tasks = useQuery({
    queryKey: ['client-tasks', accessToken, activeProject],
    enabled: Boolean(accessToken),
    queryFn: () => {
      const q = new URLSearchParams({ limit: '100' });
      if (activeProject) q.set('projectId', activeProject);
      return apiFetch<Paginated<TaskRow>>(`/tasks?${q}`, { accessToken: accessToken! });
    },
  });

  const items = deliverables.data?.items ?? [];
  const taskItems = tasks.data?.items ?? [];
  const projectItems = projects.data?.items ?? [];

  const delivered = items.filter((d) => d.status === 'APPROVED');
  const waiting = items.filter((d) => d.status === 'SUBMITTED' || d.status === 'IN_REVIEW');
  const remaining = items.filter(
    (d) => d.status === 'IN_PROGRESS' || d.status === 'DRAFT' || d.status === 'CHANGES_REQUESTED',
  );
  const upcoming = taskItems.filter((t) => t.status === 'TODO' || t.status === 'IN_PROGRESS');

  const timeline = useMemo(() => {
    const events: Array<{
      id: string;
      title: string;
      meta: string;
      at: string;
      tone: 'done' | 'wait' | 'work';
      deliverableId: string;
    }> = [];

    for (const d of items) {
      if (d.status === 'APPROVED') {
        events.push({
          id: `${d.id}-approved`,
          title: `${d.name} approved`,
          meta: d.project?.name ?? 'Project',
          at: d.updatedAt || d.submittedAt || d.createdAt || new Date().toISOString(),
          tone: 'done',
          deliverableId: d.id,
        });
      } else if (d.status === 'SUBMITTED' || d.status === 'IN_REVIEW') {
        events.push({
          id: `${d.id}-submitted`,
          title: `${d.name} ready for your review`,
          meta: d.project?.name ?? 'Project',
          at: d.submittedAt || d.updatedAt || d.createdAt || new Date().toISOString(),
          tone: 'wait',
          deliverableId: d.id,
        });
      } else if (d.status === 'CHANGES_REQUESTED') {
        events.push({
          id: `${d.id}-changes`,
          title: `${d.name} — changes in progress`,
          meta: d.project?.name ?? 'Project',
          at: d.updatedAt || d.createdAt || new Date().toISOString(),
          tone: 'work',
          deliverableId: d.id,
        });
      } else {
        events.push({
          id: `${d.id}-progress`,
          title: `${d.name} in progress`,
          meta: d.project?.name ?? 'Project',
          at: d.updatedAt || d.createdAt || new Date().toISOString(),
          tone: 'work',
          deliverableId: d.id,
        });
      }
    }

    return events.sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 12);
  }, [items]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Client"
        title="Your progress"
        description="Projects, delivered work, and what’s next — message High Level anytime."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Projects" value={projectItems.length} icon={FolderKanban} />
        <StatsCard label="Delivered" value={delivered.length} icon={CheckCircle2} delay={0.04} />
        <StatsCard
          label="Remaining"
          value={remaining.length + waiting.length}
          icon={Package}
          delay={0.08}
        />
        <StatsCard label="Upcoming" value={upcoming.length} icon={CalendarClock} delay={0.12} />
      </div>

      <MetricCard
        title="Projects"
        action={
          <Link href="/app/projects" className="text-xs font-medium text-primary">
            View all
          </Link>
        }
      >
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveProject(null)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              !activeProject ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted'
            }`}
          >
            All projects
          </button>
          {projectItems.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveProject(p.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                activeProject === p.id
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'hover:bg-muted'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {projectItems
            .filter((p) => !activeProject || p.id === activeProject)
            .map((p) => (
              <div key={p.id} className="rounded-2xl border bg-muted/15 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.client?.name ?? 'High Level project'}
                      {p.dueDate ? ` · due ${formatDate(p.dueDate)}` : ''}
                    </p>
                  </div>
                  <Badge variant="secondary">{statusLabel(p.status)}</Badge>
                </div>
                {p.description ? (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>
                ) : null}
                <p className="mt-3 text-[11px] text-muted-foreground">
                  {p._count?.deliverables ?? 0} deliverables · {p._count?.tasks ?? 0} tasks
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => setActiveProject(p.id)}
                >
                  Focus project
                </Button>
              </div>
            ))}
          {!projectItems.length ? (
            <p className="col-span-full py-8 text-center text-sm text-muted-foreground">
              No projects yet — High Level will share them here.
            </p>
          ) : null}
        </div>
      </MetricCard>

      <div className="grid gap-4 xl:grid-cols-3">
        <MetricCard title="Timeline" className="xl:col-span-1">
          <div className="space-y-3">
            {timeline.map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => setReviewId(event.deliverableId)}
                className="flex w-full gap-3 rounded-2xl border bg-background px-3 py-2.5 text-left transition hover:border-primary/30"
              >
                <span
                  className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                    event.tone === 'done'
                      ? 'bg-emerald-500'
                      : event.tone === 'wait'
                        ? 'bg-amber-500'
                        : 'bg-sky-500'
                  }`}
                />
                <span className="min-w-0">
                  <p className="truncate text-sm font-medium">{event.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {event.meta} · {formatDate(event.at)}
                  </p>
                </span>
              </button>
            ))}
            {!timeline.length ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No activity yet.</p>
            ) : null}
          </div>
        </MetricCard>

        <div className="space-y-4 xl:col-span-2">
          <WorkSection
            title="Delivered"
            empty="Nothing delivered yet."
            items={delivered}
            onOpen={setReviewId}
            accent="done"
          />
          <WorkSection
            title="Waiting on you / in review"
            empty="No items waiting for review."
            items={waiting}
            onOpen={setReviewId}
            accent="wait"
          />
          <WorkSection
            title="Remaining"
            empty="No remaining deliverables."
            items={remaining}
            onOpen={setReviewId}
            accent="work"
          />
          <MetricCard title="Upcoming work">
            <div className="space-y-2">
              {upcoming.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.project?.name ?? 'Project'}
                      {t.dueDate ? ` · due ${formatDate(t.dueDate)}` : ''}
                    </p>
                  </div>
                  <Badge variant="outline">{statusLabel(t.status)}</Badge>
                </div>
              ))}
              {!upcoming.length ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No upcoming tasks right now.
                </p>
              ) : null}
            </div>
          </MetricCard>
        </div>
      </div>

      <ReviewPanel
        open={Boolean(reviewId)}
        onOpenChange={(open) => {
          if (!open) setReviewId(null);
        }}
        targetType="DELIVERABLE"
        targetId={reviewId}
      />
    </div>
  );
}

function WorkSection({
  title,
  empty,
  items,
  onOpen,
  accent,
}: {
  title: string;
  empty: string;
  items: DeliverableRow[];
  onOpen: (id: string) => void;
  accent: 'done' | 'wait' | 'work';
}) {
  return (
    <MetricCard title={title}>
      <div className="space-y-2">
        {items.map((d) => (
          <div
            key={d.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{d.name}</p>
              <p className="text-xs text-muted-foreground">
                {d.project?.name ?? 'Project'}
                {d.kind ? ` · ${statusLabel(d.kind)}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={accent === 'done' ? 'default' : 'secondary'}
                className={accent === 'wait' ? 'bg-amber-500/15 text-amber-800' : undefined}
              >
                {statusLabel(d.status)}
              </Badge>
              <Button size="sm" variant="outline" onClick={() => onOpen(d.id)}>
                <MessageCircle className="h-3.5 w-3.5" />
                Message High Level
              </Button>
            </div>
          </div>
        ))}
        {!items.length ? (
          <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
            <CircleDashed className="h-4 w-4" />
            {empty}
          </p>
        ) : null}
      </div>
    </MetricCard>
  );
}
