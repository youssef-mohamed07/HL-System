'use client';

import { useMemo, useRef, useState, type DragEvent } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
  Skeleton,
  cn,
} from '@hl/ui';
import {
  CalendarDays,
  GripVertical,
  Handshake,
  Plus,
  Search,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { StatsCard } from '@/components/os/stats-card';

type Deal = {
  id: string;
  title: string;
  amount: string | number;
  currency: string;
  probability: number;
  expectedCloseDate?: string | null;
  client?: { id: string; name: string; companyName?: string | null };
  owner?: { firstName?: string; lastName?: string } | null;
  stageId?: string;
};

type Stage = {
  id: string;
  name: string;
  color: string;
  probability: number;
  isWon: boolean;
  isLost: boolean;
  deals: Deal[];
};

function money(amount: number, currency = 'USD') {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatClose(iso?: string | null) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return null;
  }
}

function ownerLabel(owner?: Deal['owner']) {
  if (!owner) return null;
  const name = `${owner.firstName ?? ''} ${owner.lastName ?? ''}`.trim();
  return name || null;
}

export default function CrmDealsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('crm:write'));
  const qc = useQueryClient();

  const [dragDealId, setDragDealId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const dragDealIdRef = useRef<string | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    clientId: '',
    stageId: '',
    amount: '',
    probability: '',
    expectedCloseDate: '',
  });

  const board = useQuery({
    queryKey: ['crm-board', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Stage[]>('/crm/deals/board', { accessToken: accessToken! }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-options', accessToken],
    enabled: Boolean(accessToken) && open,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const stages = board.data ?? [];
  const firstStageId = stages[0]?.id ?? '';
  const q = query.trim().toLowerCase();

  const filteredStages = useMemo(() => {
    if (!q) return stages;
    return stages.map((stage) => ({
      ...stage,
      deals: stage.deals.filter((deal) => {
        const hay = [
          deal.title,
          deal.client?.name,
          deal.client?.companyName,
          ownerLabel(deal.owner),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      }),
    }));
  }, [stages, q]);

  const stats = useMemo(() => {
    const openStages = stages.filter((s) => !s.isWon && !s.isLost);
    const openDeals = openStages.flatMap((s) => s.deals);
    const pipelineValue = openDeals.reduce((sum, d) => sum + Number(d.amount || 0), 0);
    const forecast = openDeals.reduce(
      (sum, d) => sum + Number(d.amount || 0) * (Number(d.probability || 0) / 100),
      0,
    );
    const won = stages.filter((s) => s.isWon).flatMap((s) => s.deals);
    const lost = stages.filter((s) => s.isLost).flatMap((s) => s.deals);
    const decided = won.length + lost.length;
    const winRate = decided ? Math.round((won.length / decided) * 100) : 0;
    return {
      openCount: openDeals.length,
      pipelineValue,
      forecast,
      winRate,
    };
  }, [stages]);

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/crm/deals', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          title: form.title,
          clientId: form.clientId,
          stageId: form.stageId || firstStageId,
          amount: Number(form.amount) || 0,
          probability: form.probability ? Number(form.probability) : undefined,
          expectedCloseDate: form.expectedCloseDate || undefined,
        }),
      }),
    onSuccess: () => {
      setOpen(false);
      setForm({
        title: '',
        clientId: '',
        stageId: '',
        amount: '',
        probability: '',
        expectedCloseDate: '',
      });
      void qc.invalidateQueries({ queryKey: ['crm-board'] });
    },
  });

  const moveMutation = useMutation({
    mutationFn: ({ dealId, stageId }: { dealId: string; stageId: string }) =>
      apiFetch(`/crm/deals/${dealId}/move`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ stageId }),
      }),
    onMutate: async ({ dealId, stageId }) => {
      await qc.cancelQueries({ queryKey: ['crm-board'] });
      const prev = qc.getQueryData<Stage[]>(['crm-board', accessToken]);
      if (prev) {
        const next = prev.map((s) => ({ ...s, deals: [...s.deals] }));
        let moved: Deal | null = null;
        for (const stage of next) {
          const idx = stage.deals.findIndex((d) => d.id === dealId);
          if (idx >= 0) {
            moved = stage.deals[idx]!;
            stage.deals.splice(idx, 1);
            break;
          }
        }
        if (moved) {
          const target = next.find((s) => s.id === stageId);
          if (target) {
            target.deals.unshift({
              ...moved,
              probability: moved.probability || target.probability,
              stageId,
            });
          }
        }
        qc.setQueryData(['crm-board', accessToken], next);
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(['crm-board', accessToken], ctx.prev);
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['crm-board'] }),
  });

  function clearDealDrag() {
    dragDealIdRef.current = null;
    setDragDealId(null);
    setDragOverStageId(null);
  }

  function dropOnStage(e: DragEvent, stageId: string) {
    e.preventDefault();
    e.stopPropagation();
    if (!canWrite) return;
    const dealId =
      e.dataTransfer.getData('text/plain') ||
      e.dataTransfer.getData('text/deal-id') ||
      dragDealIdRef.current ||
      dragDealId;
    clearDealDrag();
    if (!dealId) return;
    const current = stages.find((s) => s.deals.some((d) => d.id === dealId));
    if (current?.id === stageId) return;
    moveMutation.mutate({ dealId, stageId });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CRM"
        title="Pipeline"
        description="Move deals between stages. Forecast updates from probability × value."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search deals or clients…"
                className="h-10 w-56 pl-9 md:w-64"
              />
            </div>
            {canWrite ? (
              <Button
                onClick={() => {
                  setForm((f) => ({ ...f, stageId: firstStageId }));
                  setOpen(true);
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                New deal
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Open deals" value={stats.openCount} icon={Handshake} />
        <StatsCard
          label="Pipeline value"
          value={money(stats.pipelineValue)}
          icon={Wallet}
          delay={0.04}
        />
        <StatsCard
          label="Weighted forecast"
          value={money(stats.forecast)}
          icon={TrendingUp}
          delay={0.08}
        />
        <StatsCard label="Win rate" value={`${stats.winRate}%`} icon={CalendarDays} delay={0.12} />
      </div>

      {board.isLoading ? (
        <div className="flex gap-4 overflow-x-auto pb-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[32rem] w-80 shrink-0 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="relative -mx-1">
          <div className="flex gap-4 overflow-x-auto px-1 pb-4 pt-1">
            {filteredStages.map((stage) => {
              const stageValue = stage.deals.reduce((sum, d) => sum + Number(d.amount || 0), 0);
              const isDropTarget = dragOverStageId === stage.id && Boolean(dragDealId);
              const empty = stage.deals.length === 0;

              return (
                <section
                  key={stage.id}
                  aria-label={`${stage.name} stage`}
                  onDragEnter={(e) => {
                    if (!canWrite) return;
                    e.preventDefault();
                    setDragOverStageId(stage.id);
                  }}
                  onDragOver={(e) => {
                    if (!canWrite) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverStageId !== stage.id) setDragOverStageId(stage.id);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDragOverStageId((id) => (id === stage.id ? null : id));
                    }
                  }}
                  onDrop={(e) => dropOnStage(e, stage.id)}
                  className={cn(
                    'flex w-[19.5rem] shrink-0 flex-col rounded-2xl border bg-muted/40 transition-all',
                    isDropTarget
                      ? 'border-primary bg-primary/5 shadow-[0_0_0_2px_hsl(var(--primary)/0.25)]'
                      : 'border-border/70',
                    stage.isWon && 'bg-emerald-500/[0.04]',
                    stage.isLost && 'bg-rose-500/[0.04]',
                  )}
                >
                  <header className="sticky top-0 z-10 space-y-2 rounded-t-2xl border-b border-border/60 bg-background/90 px-3 py-3 backdrop-blur">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-background"
                          style={{ backgroundColor: stage.color }}
                        />
                        <h2 className="truncate text-sm font-semibold text-foreground">
                          {stage.name}
                        </h2>
                      </div>
                      <Badge variant="secondary" className="tabular-nums">
                        {stage.deals.length}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{stage.probability}% default</span>
                      <span className="font-medium tabular-nums text-foreground/80">
                        {money(stageValue)}
                      </span>
                    </div>
                  </header>

                  <div
                    className="flex min-h-[22rem] flex-1 flex-col gap-2.5 p-2.5"
                    onDragOver={(e) => {
                      if (!canWrite) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                    }}
                    onDrop={(e) => dropOnStage(e, stage.id)}
                  >
                    {empty ? (
                      <div
                        className={cn(
                          'flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-3 py-10 text-center transition-colors',
                          isDropTarget
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border/70 text-muted-foreground',
                        )}
                      >
                        <p className="text-xs font-medium">
                          {isDropTarget ? 'Drop deal here' : 'No deals in this stage'}
                        </p>
                        <p className="mt-1 text-[11px] opacity-80">
                          {canWrite ? 'Drag a card into this column' : 'Read only'}
                        </p>
                      </div>
                    ) : (
                      stage.deals.map((deal) => {
                        const dragging = dragDealId === deal.id;
                        const close = formatClose(deal.expectedCloseDate);
                        const owner = ownerLabel(deal.owner);
                        return (
                          <article
                            key={deal.id}
                            draggable={canWrite}
                            onDragStart={(e) => {
                              if (!canWrite) return;
                              e.dataTransfer.setData('text/plain', deal.id);
                              e.dataTransfer.setData('text/deal-id', deal.id);
                              e.dataTransfer.effectAllowed = 'move';
                              dragDealIdRef.current = deal.id;
                              setDragDealId(deal.id);
                            }}
                            onDragEnd={() => {
                              window.setTimeout(() => clearDealDrag(), 0);
                            }}
                            className={cn(
                              'group relative rounded-xl border border-border/80 bg-card p-3 shadow-sm transition-all',
                              canWrite && 'cursor-grab active:cursor-grabbing',
                              dragging && 'scale-[0.98] opacity-40 ring-2 ring-primary/40',
                              !dragging &&
                                'hover:-translate-y-0.5 hover:border-border hover:shadow-md',
                            )}
                          >
                            <div className="flex items-start gap-2">
                              {canWrite ? (
                                <span
                                  className="mt-0.5 text-muted-foreground/70 group-hover:text-muted-foreground"
                                  aria-hidden
                                >
                                  <GripVertical className="h-4 w-4" />
                                </span>
                              ) : null}
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold leading-snug text-foreground">
                                  {deal.title}
                                </p>
                                {deal.client ? (
                                  <Link
                                    href={`/app/clients/${deal.client.id}`}
                                    className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
                                    onClick={(e) => e.stopPropagation()}
                                    draggable={false}
                                  >
                                    {deal.client.name}
                                  </Link>
                                ) : (
                                  <p className="mt-1 text-xs text-muted-foreground">No client</p>
                                )}
                              </div>
                            </div>

                            <div className="mt-3 flex items-end justify-between gap-2 border-t border-border/60 pt-2.5">
                              <div>
                                <p className="text-sm font-semibold tabular-nums text-foreground">
                                  {money(Number(deal.amount || 0), deal.currency || 'USD')}
                                </p>
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  {deal.probability}% win chance
                                </p>
                              </div>
                              <div className="text-right text-[11px] text-muted-foreground">
                                {close ? (
                                  <p className="inline-flex items-center gap-1">
                                    <CalendarDays className="h-3 w-3" />
                                    {close}
                                  </p>
                                ) : (
                                  <p>No close date</p>
                                )}
                                {owner ? <p className="mt-0.5 truncate">{owner}</p> : null}
                              </div>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {dragDealId && canWrite ? (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-border bg-background/95 px-4 py-2 text-xs font-medium text-foreground shadow-lg backdrop-blur">
          Drop on a stage to move · Esc cancels when you release outside
        </div>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New deal</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Title</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Website redesign discovery"
              />
            </div>
            <div className="space-y-1">
              <Label>Client</Label>
              <NativeSelect
                value={form.clientId}
                onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value }))}
              >
                <option value="">Select client</option>
                {(clients.data?.items ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Stage</Label>
              <NativeSelect
                value={form.stageId || firstStageId}
                onChange={(e) => setForm((f) => ({ ...f, stageId: e.target.value }))}
              >
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Amount</Label>
                <Input
                  type="number"
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Probability %</Label>
                <Input
                  type="number"
                  value={form.probability}
                  onChange={(e) => setForm((f) => ({ ...f, probability: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Expected close</Label>
              <Input
                type="date"
                value={form.expectedCloseDate}
                onChange={(e) => setForm((f) => ({ ...f, expectedCloseDate: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={!form.title || !form.clientId || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
