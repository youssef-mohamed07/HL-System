'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  ScrollArea,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Textarea,
  cn,
} from '@hl/ui';
import {
  CheckCircle2,
  ExternalLink,
  FileUp,
  Highlighter,
  MessageCircle,
  RotateCcw,
  SendHorizonal,
  Wifi,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { getRealtimeSocket } from '@/lib/realtime';
import { isImageUrl, isVideoUrl } from '@/lib/upload';
import { isClientRole, resolveExperienceRole } from '@/lib/agency-experience';
import { useAuthStore } from '@/stores/auth-store';
import { StaffWorkForm } from '@/components/delivery/staff-work-form';
import { AnnotationMarkup } from '@/components/delivery/annotation-markup';

export type ReviewTargetType = 'DELIVERABLE' | 'TASK';

type Author = {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
};

export type ReviewComment = {
  id: string;
  body: string;
  createdAt: string;
  authorId: string;
  author?: Author | null;
};

type DeliverableDetail = {
  id: string;
  name: string;
  status: string;
  kind?: string;
  description?: string | null;
  assetUrl?: string | null;
  canvaUrl?: string | null;
  copyText?: string | null;
  submissionNote?: string | null;
  reviewNote?: string | null;
  updatedAt?: string;
  projectId: string;
  project?: { id: string; name: string; client?: { name: string } };
  assignee?: Author | null;
  task?: { id: string; name: string } | null;
};

type TaskDetail = {
  id: string;
  name: string;
  status: string;
  description?: string | null;
  submissionNote?: string | null;
  projectId: string;
  project?: { id: string; name: string; client?: { name: string } };
  assignee?: Author | null;
};

const STAFF_QUICK_REPLIES = [
  'Looks good',
  'Needs a few tweaks',
  'Please share the Canva link',
  'Approved — great work',
];

const CLIENT_QUICK_REPLIES = [
  'Looks good',
  'Please revise this',
  'Can we change the colors?',
  'When will this be ready?',
];

const COMPANY_FACE: Author = {
  id: 'high-level-company',
  firstName: 'High',
  lastName: 'Level',
  email: null,
};

function authorName(a?: Author | null) {
  if (!a) return 'High Level';
  const name = `${a.firstName ?? ''} ${a.lastName ?? ''}`.trim();
  return name || a.email || 'High Level';
}

function maskAuthorForClient(comment: ReviewComment, viewerId?: string | null): ReviewComment {
  if (!viewerId || comment.authorId === viewerId || comment.author?.id === viewerId) {
    return comment;
  }
  return { ...comment, author: COMPANY_FACE };
}

function initials(a?: Author | null) {
  const first = a?.firstName?.[0] ?? '';
  const last = a?.lastName?.[0] ?? '';
  return `${first}${last}`.toUpperCase() || (a?.email?.[0] ?? 'H').toUpperCase();
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function statusLabel(status: string) {
  return status.replaceAll('_', ' ');
}

type PanelTab = 'chat' | 'upload' | 'markup';

export function ReviewPanel({
  open,
  onOpenChange,
  targetType,
  targetId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: ReviewTargetType | null;
  targetId: string | null;
}) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const me = useAuthStore((s) => s.user);
  const can = useAuthStore((s) => s.can);
  const qc = useQueryClient();
  const clientView = isClientRole(resolveExperienceRole(me));
  const canWriteProject = can('project:write');
  const canWriteTask = can('task:write');
  const canWriteFile = can('file:write');
  const quickReplies = clientView ? CLIENT_QUICK_REPLIES : STAFF_QUICK_REPLIES;
  const [draft, setDraft] = useState('');
  const [live, setLive] = useState(false);
  const [tab, setTab] = useState<PanelTab>('chat');
  const bottomRef = useRef<HTMLDivElement>(null);
  const enabled = open && Boolean(accessToken && targetType && targetId);

  const detailPath =
    targetType === 'DELIVERABLE'
      ? `/deliverables/${targetId}`
      : targetType === 'TASK'
        ? `/tasks/${targetId}`
        : null;
  const commentsPath = detailPath ? `${detailPath}/comments` : null;

  const detail = useQuery({
    queryKey: ['review-detail', targetType, targetId, accessToken],
    enabled,
    queryFn: () =>
      apiFetch<DeliverableDetail | TaskDetail>(detailPath!, {
        accessToken: accessToken!,
      }),
  });

  const commentsQuery = useQuery({
    queryKey: ['review-comments', targetType, targetId, accessToken],
    enabled,
    queryFn: () => apiFetch<ReviewComment[]>(commentsPath!, { accessToken: accessToken! }),
  });

  const [liveComments, setLiveComments] = useState<ReviewComment[]>([]);

  const deliverable =
    targetType === 'DELIVERABLE' ? (detail.data as DeliverableDetail | undefined) : undefined;
  const task = targetType === 'TASK' ? (detail.data as TaskDetail | undefined) : undefined;
  const title = deliverable?.name ?? task?.name ?? 'Review';
  const status = deliverable?.status ?? task?.status ?? '';
  const project = deliverable?.project ?? task?.project;
  const assignee = deliverable?.assignee ?? task?.assignee;

  const showUploadTab =
    canWriteTask &&
    canWriteFile &&
    targetType === 'DELIVERABLE' &&
    Boolean(deliverable) &&
    status !== 'APPROVED';

  const showMarkupTab = targetType === 'DELIVERABLE' && Boolean(deliverable);

  const canReview =
    canWriteProject && targetType === 'DELIVERABLE' && status !== 'APPROVED' && status !== 'DRAFT';

  useEffect(() => {
    if (!open) return;
    setTab('chat');
  }, [open, targetId]);

  useEffect(() => {
    const rows = commentsQuery.data ?? [];
    setLiveComments(clientView ? rows.map((c) => maskAuthorForClient(c, me?.id)) : rows);
  }, [commentsQuery.data, targetId, targetType, clientView, me?.id]);

  useEffect(() => {
    if (!enabled || !accessToken || !targetType || !targetId) return;

    const socket = getRealtimeSocket(accessToken);
    const join = () => {
      setLive(true);
      socket.emit('review:join', { targetType, targetId });
    };
    const onDisconnect = () => setLive(false);

    if (socket.connected) join();
    socket.on('connect', join);
    socket.on('disconnect', onDisconnect);

    const onMessage = (payload: ReviewComment) => {
      const next = clientView ? maskAuthorForClient(payload, me?.id) : payload;
      setLiveComments((prev) => {
        if (prev.some((c) => c.id === next.id)) return prev;
        return [...prev, next];
      });
    };
    socket.on('review:message', onMessage);

    return () => {
      socket.emit('review:leave', { targetType, targetId });
      socket.off('connect', join);
      socket.off('disconnect', onDisconnect);
      socket.off('review:message', onMessage);
    };
  }, [enabled, accessToken, targetType, targetId, clientView, me?.id]);

  useEffect(() => {
    if (tab === 'chat') bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [liveComments.length, open, tab]);

  useEffect(() => {
    if (!open) setDraft('');
  }, [open, targetId]);

  const send = useMutation({
    mutationFn: (body: string) =>
      apiFetch<ReviewComment>(commentsPath!, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ body }),
      }),
    onSuccess: (comment) => {
      const next = clientView ? maskAuthorForClient(comment, me?.id) : comment;
      setLiveComments((prev) => {
        if (prev.some((c) => c.id === next.id)) return prev;
        return [...prev, next];
      });
      setDraft('');
    },
  });

  const review = useMutation({
    mutationFn: (nextStatus: 'APPROVED' | 'CHANGES_REQUESTED') =>
      apiFetch(`/deliverables/${targetId}/review`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ status: nextStatus }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['deliverables'] });
      void qc.invalidateQueries({ queryKey: ['review-detail', targetType, targetId] });
    },
  });

  const submitMessage = (body?: string) => {
    const text = (body ?? draft).trim();
    if (!text || send.isPending) return;
    send.mutate(text);
  };

  const asset = deliverable?.assetUrl ?? '';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          'flex h-full max-h-screen w-full flex-col gap-0 overflow-hidden p-0',
          tab === 'markup' ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <SheetHeader className="shrink-0 space-y-2 border-b px-5 py-4 pr-12 text-left">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <SheetTitle className="truncate text-base">{title}</SheetTitle>
              <SheetDescription className="truncate text-xs">
                {project?.name ?? 'Project'}
                {clientView
                  ? ' · High Level'
                  : [
                      project?.client?.name ? ` · ${project.client.name}` : '',
                      assignee ? ` · ${authorName(assignee)}` : '',
                    ].join('')}
              </SheetDescription>
            </div>
            <div
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium',
                live ? 'bg-emerald-500/10 text-emerald-700' : 'bg-muted text-muted-foreground',
              )}
            >
              <Wifi className="h-3 w-3" />
              {live ? 'Live' : '…'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {status ? <Badge variant="secondary">{statusLabel(status)}</Badge> : null}
            {deliverable?.kind ? (
              <Badge variant="outline">{statusLabel(deliverable.kind)}</Badge>
            ) : null}
            {canReview ? (
              <>
                <Button
                  size="sm"
                  className="h-7"
                  onClick={() => review.mutate('APPROVED')}
                  disabled={review.isPending}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7"
                  onClick={() => review.mutate('CHANGES_REQUESTED')}
                  disabled={review.isPending}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Changes
                </Button>
              </>
            ) : null}
            {project?.id && !clientView ? (
              <Button asChild size="sm" variant="ghost" className="h-7">
                <Link href={`/app/projects/${project.id}`}>Project</Link>
              </Button>
            ) : null}
          </div>

          {showUploadTab || showMarkupTab ? (
            <div
              className={cn(
                'grid gap-1 rounded-xl bg-muted/50 p-1',
                showUploadTab && showMarkupTab ? 'grid-cols-3' : 'grid-cols-2',
              )}
            >
              <button
                type="button"
                onClick={() => setTab('chat')}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                  tab === 'chat'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <MessageCircle className="h-4 w-4" />
                Chat
                {liveComments.length ? (
                  <span className="rounded-full bg-primary/10 px-1.5 text-[10px] text-primary">
                    {liveComments.length}
                  </span>
                ) : null}
              </button>
              {showMarkupTab ? (
                <button
                  type="button"
                  onClick={() => setTab('markup')}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                    tab === 'markup'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Highlighter className="h-4 w-4" />
                  Markup
                </button>
              ) : null}
              {showUploadTab ? (
                <button
                  type="button"
                  onClick={() => setTab('upload')}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                    tab === 'upload'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <FileUp className="h-4 w-4" />
                  Upload
                </button>
              ) : null}
            </div>
          ) : null}
        </SheetHeader>

        {tab === 'markup' && showMarkupTab && deliverable ? (
          <ScrollArea className="min-h-0 flex-1 px-5">
            <AnnotationMarkup deliverableId={deliverable.id} assetUrl={deliverable.assetUrl} />
          </ScrollArea>
        ) : tab === 'upload' && showUploadTab && deliverable ? (
          <ScrollArea className="min-h-0 flex-1 px-5">
            <div className="space-y-4 py-4">
              {(asset || deliverable.canvaUrl || deliverable.copyText) && (
                <div className="rounded-2xl border bg-muted/15 p-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Current file</p>
                  {asset && isImageUrl(asset) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={asset} alt="" className="max-h-28 w-full rounded-xl object-cover" />
                  ) : null}
                  {asset && isVideoUrl(asset) ? (
                    <video src={asset} controls className="max-h-28 w-full rounded-xl" />
                  ) : null}
                  {deliverable.canvaUrl ? (
                    <Button asChild size="sm" variant="outline" className="mt-2">
                      <a href={deliverable.canvaUrl} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open Canva
                      </a>
                    </Button>
                  ) : null}
                </div>
              )}
              <StaffWorkForm
                key={`${deliverable.id}-${deliverable.updatedAt ?? deliverable.assetUrl ?? ''}`}
                deliverableId={deliverable.id}
                initialAssetUrl={deliverable.assetUrl}
                initialCanvaUrl={deliverable.canvaUrl}
                initialCopyText={deliverable.copyText}
                status={status}
                onSubmitted={() => setTab('chat')}
              />
            </div>
          </ScrollArea>
        ) : (
          <>
            {(deliverable?.assetUrl || deliverable?.canvaUrl || deliverable?.copyText) &&
            !showUploadTab ? (
              <div className="shrink-0 border-b px-5 py-3">
                {asset && isImageUrl(asset) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={asset}
                    alt=""
                    className="mb-2 max-h-32 w-full rounded-xl object-cover"
                  />
                ) : null}
                {asset && isVideoUrl(asset) ? (
                  <video src={asset} controls className="mb-2 max-h-32 w-full rounded-xl" />
                ) : null}
                {deliverable?.canvaUrl ? (
                  <Button asChild size="sm" variant="outline">
                    <a href={deliverable.canvaUrl} target="_blank" rel="noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Canva
                    </a>
                  </Button>
                ) : null}
                {deliverable?.copyText ? (
                  <p className="mt-2 line-clamp-3 text-xs text-muted-foreground whitespace-pre-wrap">
                    {deliverable.copyText}
                  </p>
                ) : null}
              </div>
            ) : null}

            {task && !deliverable ? (
              <div className="shrink-0 border-b px-5 py-3">
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {task.description || task.submissionNote || 'Chat about this task below.'}
                </p>
              </div>
            ) : null}

            <ScrollArea className="min-h-0 flex-1 px-4">
              <div className="space-y-3 py-4">
                {liveComments.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed px-4 py-12 text-center">
                    <MessageCircle className="h-6 w-6 text-primary" />
                    <p className="text-sm font-medium">Chat is live here</p>
                    <p className="max-w-[220px] text-xs text-muted-foreground">
                      Send a message — it appears instantly, no refresh.
                    </p>
                  </div>
                ) : (
                  liveComments.map((c) => {
                    const mine = c.authorId === me?.id || c.author?.id === me?.id;
                    return (
                      <div
                        key={c.id}
                        className={cn(
                          'flex items-end gap-2',
                          mine ? 'justify-end' : 'justify-start',
                        )}
                      >
                        {!mine ? (
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarFallback className="text-[10px]">
                              {initials(c.author)}
                            </AvatarFallback>
                          </Avatar>
                        ) : null}
                        <div
                          className={cn(
                            'max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
                            mine
                              ? 'rounded-br-md bg-primary text-primary-foreground'
                              : 'rounded-bl-md border bg-background',
                          )}
                        >
                          {!mine ? (
                            <p className="mb-0.5 text-[11px] font-medium text-muted-foreground">
                              {authorName(c.author)}
                            </p>
                          ) : null}
                          <p className="whitespace-pre-wrap leading-relaxed">{c.body}</p>
                          <p
                            className={cn(
                              'mt-1 text-[10px] tabular-nums',
                              mine ? 'text-primary-foreground/70' : 'text-muted-foreground',
                            )}
                          >
                            {formatTime(c.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>
            </ScrollArea>

            <div className="shrink-0 border-t bg-background px-4 py-3">
              <div className="mb-2 flex gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {quickReplies.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => submitMessage(q)}
                    disabled={send.isPending}
                    className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] transition hover:bg-muted disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex items-end gap-2">
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={clientView ? 'Message High Level…' : 'Write a message…'}
                  className="min-h-[44px] max-h-28 resize-none rounded-2xl"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      submitMessage();
                    }
                  }}
                />
                <Button
                  size="icon"
                  className="h-11 w-11 shrink-0 rounded-2xl"
                  disabled={!draft.trim() || send.isPending}
                  onClick={() => submitMessage()}
                >
                  <SendHorizonal className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
