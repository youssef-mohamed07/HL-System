'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Textarea, cn } from '@hl/ui';
import {
  CheckCircle2,
  ClipboardCheck,
  FileImage,
  FolderKanban,
  History,
  Share2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { StatsCard } from '@/components/os/stats-card';

type Decision = 'APPROVED' | 'ADVANCED' | 'CHANGES_REQUESTED' | 'PUBLISHED' | 'ARCHIVED';

type InboxItem = {
  id: string;
  name?: string;
  title?: string;
  status: string;
  approvalStage?: string;
  stageLabel?: string;
  canAct?: boolean;
  platform?: string;
  submissionNote?: string | null;
  reviewNote?: string | null;
  project?: { id: string; name: string; client?: { id: string; name: string } | null };
  assignee?: { id: string; firstName: string; lastName: string } | null;
};

type HistoryEvent = {
  id: string;
  decision: string;
  note?: string | null;
  fromStage?: string | null;
  toStage?: string | null;
  fromStatus?: string | null;
  toStatus?: string | null;
  createdAt: string;
  actor?: { firstName?: string; lastName?: string; email?: string } | null;
};

type Selection = { kind: 'deliverable' | 'post'; id: string };

const FLOW = [
  'DRAFT',
  'INTERNAL_REVIEW',
  'CREATIVE_DIRECTOR_REVIEW',
  'MANAGER_REVIEW',
  'CLIENT_REVIEW',
  'APPROVED',
  'PUBLISHED',
  'ARCHIVED',
] as const;

function primaryAction(stage?: string): { decision: Decision; label: string } {
  switch (stage) {
    case 'APPROVED':
      return { decision: 'PUBLISHED', label: 'Publish' };
    case 'PUBLISHED':
      return { decision: 'ARCHIVED', label: 'Archive' };
    case 'CLIENT_REVIEW':
      return { decision: 'APPROVED', label: 'Approve' };
    default:
      return { decision: 'ADVANCED', label: 'Advance to next stage' };
  }
}

function personName(u?: { firstName?: string; lastName?: string } | null) {
  if (!u) return null;
  return `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || null;
}

function itemTitle(item: InboxItem) {
  return item.name ?? item.title ?? 'Untitled';
}

function stageTone(stage?: string) {
  switch (stage) {
    case 'APPROVED':
    case 'PUBLISHED':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'CLIENT_REVIEW':
    case 'MANAGER_REVIEW':
    case 'CREATIVE_DIRECTOR_REVIEW':
    case 'INTERNAL_REVIEW':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
    case 'ARCHIVED':
      return 'border-border bg-muted text-muted-foreground';
    default:
      return 'border-border bg-muted/60 text-muted-foreground';
  }
}

export default function ApprovalsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canApprove = useAuthStore((s) => s.can('approval:approve'));
  const canContentApprove = useAuthStore((s) => s.can('content:approve'));
  const canDeliverableApprove = useAuthStore((s) => s.can('deliverable:approve'));
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Selection | null>(null);
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [kindFilter, setKindFilter] = useState<'ALL' | 'deliverable' | 'post'>('ALL');
  const [note, setNote] = useState('');

  const workflow = useQuery({
    queryKey: ['approvals-workflow', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{ stages: Array<{ key: string; label: string }>; flow: string[] }>(
        '/approvals/workflow',
        { accessToken: accessToken! },
      ),
  });

  const inbox = useQuery({
    queryKey: ['approvals-inbox', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{ stages: string[]; deliverables: InboxItem[]; posts: InboxItem[] }>(
        '/approvals/inbox',
        { accessToken: accessToken! },
      ),
  });

  const history = useQuery({
    queryKey: ['approvals-history', selected?.kind, selected?.id, accessToken],
    enabled: Boolean(accessToken && selected),
    queryFn: () => {
      const q =
        selected!.kind === 'deliverable'
          ? `deliverableId=${selected!.id}`
          : `socialPostId=${selected!.id}`;
      return apiFetch<HistoryEvent[]>(`/approvals/history?${q}`, {
        accessToken: accessToken!,
      });
    },
  });

  const stageLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of workflow.data?.stages ?? []) map.set(s.key, s.label);
    return map;
  }, [workflow.data?.stages]);

  const unified = useMemo(() => {
    const deliverables = (inbox.data?.deliverables ?? []).map((d) => ({
      ...d,
      kind: 'deliverable' as const,
    }));
    const posts = (inbox.data?.posts ?? []).map((p) => ({
      ...p,
      kind: 'post' as const,
    }));
    return [...deliverables, ...posts];
  }, [inbox.data]);

  const filtered = useMemo(() => {
    return unified.filter((item) => {
      if (kindFilter !== 'ALL' && item.kind !== kindFilter) return false;
      if (stageFilter !== 'ALL' && item.approvalStage !== stageFilter) return false;
      return true;
    });
  }, [unified, kindFilter, stageFilter]);

  const counts = useMemo(() => {
    const byStage: Record<string, number> = {};
    let actionable = 0;
    for (const item of unified) {
      const stage = item.approvalStage ?? 'DRAFT';
      byStage[stage] = (byStage[stage] ?? 0) + 1;
      if (item.canAct) actionable += 1;
    }
    return {
      total: unified.length,
      deliverables: inbox.data?.deliverables?.length ?? 0,
      posts: inbox.data?.posts?.length ?? 0,
      actionable,
      byStage,
    };
  }, [unified, inbox.data]);

  useEffect(() => {
    if (!selected && filtered.length) {
      setSelected({ kind: filtered[0]!.kind, id: filtered[0]!.id });
    }
  }, [filtered, selected]);

  useEffect(() => {
    if (!selected) return;
    const stillThere = filtered.some((i) => i.kind === selected.kind && i.id === selected.id);
    if (!stillThere) {
      setSelected(filtered[0] ? { kind: filtered[0].kind, id: filtered[0].id } : null);
    }
  }, [filtered, selected]);

  const selectedItem = useMemo(() => {
    if (!selected) return null;
    return unified.find((i) => i.kind === selected.kind && i.id === selected.id) ?? null;
  }, [selected, unified]);

  const reviewStages = useMemo(() => {
    const fromInbox = inbox.data?.stages?.length
      ? inbox.data.stages
      : ['INTERNAL_REVIEW', 'CREATIVE_DIRECTOR_REVIEW', 'MANAGER_REVIEW', 'CLIENT_REVIEW'];
    const order = workflow.data?.flow?.length ? workflow.data.flow : [...FLOW];
    return order.filter((s) => fromInbox.includes(s));
  }, [inbox.data?.stages, workflow.data?.flow]);

  const decide = useMutation({
    mutationFn: (p: {
      kind: 'deliverable' | 'post';
      id: string;
      decision: Decision;
      note?: string;
    }) =>
      apiFetch(
        p.kind === 'deliverable'
          ? `/approvals/deliverables/${p.id}/decide`
          : `/approvals/social-posts/${p.id}/decide`,
        {
          method: 'POST',
          accessToken: accessToken!,
          body: JSON.stringify({ decision: p.decision, note: p.note || undefined }),
        },
      ),
    onSuccess: () => {
      setNote('');
      qc.invalidateQueries({ queryKey: ['approvals-inbox'] });
      qc.invalidateQueries({ queryKey: ['approvals-history'] });
    },
  });

  const action = primaryAction(selectedItem?.approvalStage);

  function canActOn(item: InboxItem, kind: 'deliverable' | 'post') {
    if (item.canAct) return true;
    if (kind === 'post') return canContentApprove || canApprove;
    return canDeliverableApprove || canApprove;
  }

  function runDecision(decision: Decision) {
    if (!selected) return;
    decide.mutate({
      kind: selected.kind,
      id: selected.id,
      decision,
      note: note.trim() || undefined,
    });
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Delivery"
        title="Approvals"
        description="Review what’s waiting, advance the stage, or send it back with clear notes."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="In inbox"
          value={counts.total}
          delta={`${counts.deliverables} deliverables · ${counts.posts} content`}
          icon={ClipboardCheck}
        />
        <StatsCard
          label="Your turn"
          value={counts.actionable}
          delta={counts.actionable ? 'Ready for your decision' : 'Nothing blocked on you'}
          delay={0.04}
        />
        <StatsCard
          label="In CD / Manager"
          value={
            (counts.byStage.CREATIVE_DIRECTOR_REVIEW ?? 0) + (counts.byStage.MANAGER_REVIEW ?? 0)
          }
          delay={0.08}
        />
        <StatsCard
          label="With client"
          value={counts.byStage.CLIENT_REVIEW ?? 0}
          icon={CheckCircle2}
          delay={0.12}
        />
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStageFilter('ALL')}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-medium transition',
              stageFilter === 'ALL'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            All stages
            <span className="ml-1 opacity-70">{counts.total}</span>
          </button>
          {reviewStages.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setStageFilter(key)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition',
                stageFilter === key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground',
              )}
            >
              {stageLabels.get(key) ?? key.replaceAll('_', ' ')}
              <span className="ml-1 opacity-70">{counts.byStage[key] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['ALL', 'Everything'],
              ['deliverable', 'Deliverables'],
              ['post', 'Content'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setKindFilter(key)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition',
                kindFilter === key
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border/70 text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-[22px] border border-dashed border-border/80 px-6 py-14 text-center">
              <p className="text-sm text-muted-foreground">Nothing in this filter.</p>
            </div>
          ) : (
            filtered.map((item) => {
              const active = selected?.kind === item.kind && selected.id === item.id;
              const stage = item.approvalStage ?? item.status;
              return (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onClick={() => setSelected({ kind: item.kind, id: item.id })}
                  className={cn(
                    'flex w-full items-start gap-4 rounded-[22px] border px-5 py-4 text-left transition',
                    active
                      ? 'border-primary/40 bg-primary/5 shadow-sm'
                      : 'border-border/70 bg-card/60 hover:border-primary/25 hover:bg-muted/30',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 rounded-2xl p-2.5',
                      item.kind === 'deliverable'
                        ? 'bg-teal-500/10 text-teal-700'
                        : 'bg-fuchsia-500/10 text-fuchsia-700',
                    )}
                  >
                    {item.kind === 'deliverable' ? (
                      <FileImage className="h-4 w-4" />
                    ) : (
                      <Share2 className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold">{itemTitle(item)}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {item.kind === 'post' && item.platform ? `${item.platform} · ` : ''}
                          {item.project?.client?.name ?? 'Client'}
                          {item.project?.name ? ` · ${item.project.name}` : ''}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn('shrink-0 font-medium', stageTone(stage))}
                      >
                        {stageLabels.get(stage) ?? item.stageLabel ?? stage.replaceAll('_', ' ')}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="rounded-full bg-muted px-2 py-0.5">
                        {item.kind === 'deliverable' ? 'Deliverable' : 'Content'}
                      </span>
                      {item.assignee ? <span>Owner {personName(item.assignee)}</span> : null}
                      {item.canAct ? (
                        <span className="font-medium text-primary">Your action needed</span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </section>

        <aside className="h-fit space-y-5 rounded-[22px] border border-border/70 bg-card/70 p-5 xl:sticky xl:top-24">
          {!selectedItem || !selected ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Select an item to review and decide.
            </p>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={cn(stageTone(selectedItem.approvalStage))}>
                    {stageLabels.get(selectedItem.approvalStage ?? '') ??
                      selectedItem.stageLabel ??
                      selectedItem.approvalStage}
                  </Badge>
                  <Badge variant="secondary">
                    {selected.kind === 'deliverable' ? 'Deliverable' : 'Content'}
                  </Badge>
                </div>
                <h3 className="text-xl font-semibold leading-snug">{itemTitle(selectedItem)}</h3>
                <p className="text-sm text-muted-foreground">
                  {selectedItem.project?.client?.name}
                  {selectedItem.assignee ? ` · ${personName(selectedItem.assignee)}` : ''}
                </p>
                {selectedItem.project?.id ? (
                  <Link
                    href={`/app/projects/${selectedItem.project.id}`}
                    className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                  >
                    <FolderKanban className="h-3.5 w-3.5" />
                    {selectedItem.project.name}
                  </Link>
                ) : null}
              </div>

              {selectedItem.submissionNote ? (
                <div className="rounded-2xl bg-muted/40 px-4 py-3 text-sm leading-relaxed">
                  {selectedItem.submissionNote}
                </div>
              ) : null}

              {canActOn(selectedItem, selected.kind) ? (
                <div className="space-y-3 rounded-2xl border border-border/60 p-4">
                  <p className="text-sm font-semibold">Your decision</p>
                  <Textarea
                    placeholder="Add a note for the next reviewer or the creator…"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      disabled={decide.isPending}
                      onClick={() => runDecision(action.decision)}
                    >
                      {action.label}
                    </Button>
                    {selectedItem.approvalStage !== 'APPROVED' &&
                    selectedItem.approvalStage !== 'PUBLISHED' &&
                    selectedItem.approvalStage !== 'ARCHIVED' ? (
                      <Button
                        variant="outline"
                        disabled={decide.isPending}
                        onClick={() => runDecision('CHANGES_REQUESTED')}
                      >
                        Request changes
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : (
                <p className="rounded-2xl bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                  You’re viewing this item, but another role owns the current stage.
                </p>
              )}

              <div className="space-y-3">
                <h4 className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <History className="h-3.5 w-3.5 text-muted-foreground" />
                  History
                </h4>
                {(history.data ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No events yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {(history.data ?? []).map((ev) => (
                      <li key={ev.id} className="rounded-2xl border border-border/60 px-4 py-3">
                        <p className="text-sm font-medium">
                          {ev.decision.replaceAll('_', ' ')}
                          {ev.toStage
                            ? ` → ${stageLabels.get(ev.toStage) ?? ev.toStage.replaceAll('_', ' ')}`
                            : ''}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {[ev.actor?.firstName, ev.actor?.lastName].filter(Boolean).join(' ') ||
                            ev.actor?.email ||
                            'System'}
                          {' · '}
                          {new Date(ev.createdAt).toLocaleString()}
                        </p>
                        {ev.note ? (
                          <p className="mt-2 text-sm text-foreground/90">{ev.note}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
