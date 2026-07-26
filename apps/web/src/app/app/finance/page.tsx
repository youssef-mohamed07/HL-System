'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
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
  cn,
} from '@hl/ui';
import {
  AlertTriangle,
  CircleDollarSign,
  Download,
  FileText,
  Plus,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';
import { ResourceTable } from '@/components/os/data-table';
import { InvoiceComposer } from './invoice-composer';

type Invoice = {
  id: string;
  number: string;
  status: string;
  amount: number;
  currency: string;
  dueDate?: string | null;
  issuedAt?: string | null;
  paidAt?: string | null;
  notes?: string | null;
  client?: { id: string; name: string };
  project?: { id: string; name: string } | null;
};

type FinanceSummary = {
  currency: string;
  counts: { drafts: number; open: number; overdue: number; paid: number; total: number };
  amounts: { open: number; overdue: number; paid: number; paidMtd: number };
  aging: Record<string, number>;
  topClients: Array<{
    clientId: string;
    clientName: string;
    openAmount: number;
    overdueAmount: number;
    count: number;
  }>;
  recentOpen: Invoice[];
};

type Statement = {
  client: { id: string; name: string; email?: string | null };
  currency: string;
  balanceDue: number;
  totalPaid: number;
  invoices: Invoice[];
};

type StatusFilter = 'ALL' | 'DRAFT' | 'OPEN' | 'OVERDUE' | 'PAID' | 'VOID';

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

function statusTone(status: string) {
  switch (status) {
    case 'PAID':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'OVERDUE':
      return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
    case 'SENT':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
    case 'DRAFT':
      return 'border-border bg-muted text-muted-foreground';
    case 'VOID':
      return 'border-border bg-muted/50 text-muted-foreground line-through';
    default:
      return '';
  }
}

function dueLabel(dueDate?: string | null, status?: string) {
  if (!dueDate) return { text: 'No due date', tone: 'text-muted-foreground' };
  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const dateText = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  if (status === 'PAID' || status === 'VOID') {
    return { text: dateText, tone: 'text-muted-foreground' };
  }
  if (days < 0) {
    return { text: `${dateText} · ${Math.abs(days)}d overdue`, tone: 'text-rose-600' };
  }
  if (days === 0) return { text: `${dateText} · due today`, tone: 'text-amber-600' };
  if (days <= 7) return { text: `${dateText} · in ${days}d`, tone: 'text-amber-600' };
  return { text: dateText, tone: 'text-muted-foreground' };
}

function downloadBase64Pdf(fileName: string, base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export default function FinancePage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('invoice:write') || s.can('finance:write'));
  const canPickClient = useAuthStore((s) => s.can('crm:read'));
  const qc = useQueryClient();

  const [filterClientId, setFilterClientId] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [statementClientId, setStatementClientId] = useState('');
  const [payTarget, setPayTarget] = useState<Invoice | null>(null);
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payReference, setPayReference] = useState('');

  const summary = useQuery({
    queryKey: ['finance-summary', filterClientId, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<FinanceSummary>(
        `/finance/summary${filterClientId ? `?clientId=${filterClientId}` : ''}`,
        { accessToken: accessToken! },
      ),
  });

  const invoices = useQuery({
    queryKey: ['invoices', filterClientId, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Invoice[]>(`/invoices${filterClientId ? `?clientId=${filterClientId}` : ''}`, {
        accessToken: accessToken!,
      }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-mini', accessToken],
    enabled: Boolean(accessToken) && canPickClient,
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string }> }>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const statement = useQuery({
    queryKey: ['finance-statement', statementClientId, accessToken],
    enabled: Boolean(accessToken) && Boolean(statementClientId),
    queryFn: () =>
      apiFetch<Statement>(`/finance/clients/${statementClientId}/statement`, {
        accessToken: accessToken!,
      }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['invoices'] });
    qc.invalidateQueries({ queryKey: ['finance-summary'] });
    qc.invalidateQueries({ queryKey: ['finance-statement'] });
  };

  const downloadPdf = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ fileName: string; base64: string }>(`/invoices/${id}/pdf`, {
        accessToken: accessToken!,
      }),
    onSuccess: (file) => downloadBase64Pdf(file.fileName, file.base64),
  });

  const send = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/invoices/${id}/send`, { method: 'POST', accessToken: accessToken! }),
    onSuccess: invalidate,
  });

  const markPaid = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/invoices/${id}/paid`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          method: payMethod,
          reference: payReference.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      setPayTarget(null);
      setPayReference('');
      invalidate();
    },
  });

  const voidInv = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/invoices/${id}/void`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ reason: 'Voided from finance desk' }),
      }),
    onSuccess: invalidate,
  });

  const syncOverdue = useMutation({
    mutationFn: () =>
      apiFetch('/finance/sync-overdue', { method: 'POST', accessToken: accessToken! }),
    onSuccess: invalidate,
  });

  const s = summary.data;
  const currency = s?.currency ?? 'USD';
  const agingTotal = Object.values(s?.aging ?? {}).reduce((a, b) => a + b, 0) || 1;

  const filteredInvoices = useMemo(() => {
    const rows = invoices.data ?? [];
    if (statusFilter === 'ALL') return rows;
    if (statusFilter === 'OPEN') {
      return rows.filter((i) => i.status === 'SENT' || i.status === 'OVERDUE');
    }
    return rows.filter((i) => i.status === statusFilter);
  }, [invoices.data, statusFilter]);

  const statusTabs: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: s?.counts.total ?? invoices.data?.length ?? 0 },
    { key: 'DRAFT', label: 'Drafts', count: s?.counts.drafts ?? 0 },
    { key: 'OPEN', label: 'Open', count: s?.counts.open ?? 0 },
    { key: 'OVERDUE', label: 'Overdue', count: s?.counts.overdue ?? 0 },
    { key: 'PAID', label: 'Paid', count: s?.counts.paid ?? 0 },
  ];

  const columns = useMemo<ColumnDef<Invoice, unknown>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Invoice',
        cell: ({ row }) => (
          <div className="min-w-[140px]">
            <p className="font-medium">{row.original.number}</p>
            {row.original.project ? (
              <Link
                href={`/app/projects/${row.original.project.id}`}
                className="text-xs text-muted-foreground hover:text-primary hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                {row.original.project.name}
              </Link>
            ) : row.original.notes ? (
              <p className="truncate text-xs text-muted-foreground">{row.original.notes}</p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'client',
        header: 'Client',
        cell: ({ row }) =>
          row.original.client ? (
            <button
              type="button"
              className="text-left text-sm hover:underline"
              onClick={() => {
                setStatementClientId(row.original.client!.id);
                setFilterClientId(row.original.client!.id);
              }}
            >
              {row.original.client.name}
            </button>
          ) : (
            '—'
          ),
      },
      {
        id: 'amount',
        header: 'Amount',
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {money(Number(row.original.amount), row.original.currency)}
          </span>
        ),
      },
      {
        id: 'due',
        header: 'Due',
        cell: ({ row }) => {
          const due = dueLabel(row.original.dueDate, row.original.status);
          return <span className={cn('text-sm', due.tone)}>{due.text}</span>;
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ getValue }) => {
          const status = String(getValue());
          return (
            <Badge variant="outline" className={cn('font-medium', statusTone(status))}>
              {status}
            </Badge>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const st = row.original.status;
          return (
            <div className="flex flex-wrap justify-end gap-1.5">
              <Button
                size="sm"
                variant="outline"
                disabled={downloadPdf.isPending}
                onClick={() => downloadPdf.mutate(row.original.id)}
              >
                <Download className="mr-1 h-3.5 w-3.5" />
                PDF
              </Button>
              {canWrite && st === 'DRAFT' ? (
                <Button size="sm" onClick={() => send.mutate(row.original.id)}>
                  Send
                </Button>
              ) : null}
              {canWrite && (st === 'SENT' || st === 'OVERDUE') ? (
                <Button size="sm" onClick={() => setPayTarget(row.original)}>
                  Mark paid
                </Button>
              ) : null}
              {canWrite && st !== 'PAID' && st !== 'VOID' ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-muted-foreground"
                  onClick={() => voidInv.mutate(row.original.id)}
                >
                  Void
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [canWrite, downloadPdf, send, voidInv],
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Business"
        title="Finance"
        description="Who owes you, what’s overdue, and what to send or collect next."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canPickClient ? (
              <NativeSelect
                value={filterClientId}
                onChange={(e) => {
                  setFilterClientId(e.target.value);
                  if (e.target.value) setStatementClientId(e.target.value);
                }}
              >
                <option value="">All clients</option>
                {(clients.data?.items ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            ) : null}
            {canWrite ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => syncOverdue.mutate()}
                  disabled={syncOverdue.isPending}
                >
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                  Sync overdue
                </Button>
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  New invoice
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="Open AR"
          value={money(s?.amounts.open ?? 0, currency)}
          delta={`${s?.counts.open ?? 0} invoices waiting`}
          icon={Wallet}
        />
        <StatsCard
          label="Overdue"
          value={money(s?.amounts.overdue ?? 0, currency)}
          delta={
            (s?.counts.overdue ?? 0) > 0 ? `${s?.counts.overdue} need follow-up` : 'Nothing late'
          }
          icon={AlertTriangle}
          delay={0.04}
        />
        <StatsCard
          label="Paid MTD"
          value={money(s?.amounts.paidMtd ?? 0, currency)}
          delta={`${s?.counts.paid ?? 0} paid total`}
          icon={CircleDollarSign}
          delay={0.08}
        />
        <StatsCard
          label="Drafts"
          value={String(s?.counts.drafts ?? 0)}
          delta="Ready to send"
          icon={FileText}
          delay={0.12}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <MetricCard title="Aging" className="lg:col-span-3" delay={0.05}>
          <div className="space-y-3">
            {(
              [
                ['current', 'Current', 'Not due yet'],
                ['1_30', '1–30 days', 'Just late'],
                ['31_60', '31–60 days', 'Follow up'],
                ['61_90', '61–90 days', 'Escalate'],
                ['90_plus', '90+ days', 'Critical'],
              ] as const
            ).map(([key, label, hint]) => {
              const amount = s?.aging?.[key] ?? 0;
              const pct = Math.round((amount / agingTotal) * 100);
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div>
                      <span className="font-medium">{label}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{hint}</span>
                    </div>
                    <span className="font-semibold tabular-nums">{money(amount, currency)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        key === 'current' && 'bg-sky-500/80',
                        key === '1_30' && 'bg-amber-500/80',
                        key === '31_60' && 'bg-orange-500/80',
                        key === '61_90' && 'bg-rose-500/70',
                        key === '90_plus' && 'bg-rose-700/80',
                      )}
                      style={{ width: `${amount > 0 ? Math.max(pct, 4) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </MetricCard>

        <MetricCard title="Who owes you" className="lg:col-span-2" delay={0.08}>
          <div className="space-y-1">
            {(s?.topClients ?? []).map((c) => (
              <button
                key={c.clientId}
                type="button"
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-muted/50"
                onClick={() => {
                  setStatementClientId(c.clientId);
                  setFilterClientId(c.clientId);
                }}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{c.clientName}</span>
                  <span className="text-xs text-muted-foreground">
                    {c.count} open
                    {c.overdueAmount > 0 ? ` · ${money(c.overdueAmount, currency)} overdue` : ''}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {money(c.openAmount, currency)}
                </span>
              </button>
            ))}
            {!s?.topClients?.length ? (
              <div className="space-y-3 py-8 text-center">
                <Receipt className="mx-auto h-8 w-8 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">No open balances</p>
                {canWrite ? (
                  <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Create invoice
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </MetricCard>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Invoices
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {statusTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium transition',
                  statusFilter === tab.key
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                {tab.label}
                <span className="ml-1 opacity-70">{tab.count}</span>
              </button>
            ))}
          </div>
        </div>

        <ResourceTable
          columns={columns}
          data={filteredInvoices}
          loading={invoices.isLoading}
          searchKey="number"
          searchPlaceholder="Search invoice #…"
          getRowId={(row) => row.id}
          enableSelection={false}
          emptyTitle="No invoices here"
          emptyDescription={
            canWrite
              ? 'Create a draft with logo & e-invoice fields, download the PDF, then send.'
              : 'No invoices match this filter.'
          }
          pageSize={10}
        />
      </div>

      <MetricCard
        title="Client statement"
        action={
          canPickClient ? (
            <NativeSelect
              value={statementClientId}
              onChange={(e) => setStatementClientId(e.target.value)}
            >
              <option value="">Select client</option>
              {(clients.data?.items ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          ) : null
        }
      >
        {statement.data ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-border/60 bg-muted/30 px-4 py-3">
                <p className="text-xs text-muted-foreground">Client</p>
                <p className="font-medium">{statement.data.client.name}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/30 px-4 py-3">
                <p className="text-xs text-muted-foreground">Balance due</p>
                <p className="font-semibold tabular-nums">
                  {money(statement.data.balanceDue, statement.data.currency)}
                </p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/30 px-4 py-3">
                <p className="text-xs text-muted-foreground">Total paid</p>
                <p className="font-semibold tabular-nums">
                  {money(statement.data.totalPaid, statement.data.currency)}
                </p>
              </div>
            </div>
            <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border">
              {statement.data.invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {inv.number}{' '}
                      <Badge
                        variant="outline"
                        className={cn('ml-1 align-middle text-[10px]', statusTone(inv.status))}
                      >
                        {inv.status}
                      </Badge>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {dueLabel(inv.dueDate, inv.status).text}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8"
                      disabled={downloadPdf.isPending}
                      onClick={() => downloadPdf.mutate(inv.id)}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                    <span className="font-semibold tabular-nums">
                      {money(Number(inv.amount), inv.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="py-6 text-sm text-muted-foreground">
            Pick a client above (or click a name in Who owes you) to see their full statement.
          </p>
        )}
      </MetricCard>

      {accessToken ? (
        <InvoiceComposer
          open={createOpen}
          onOpenChange={setCreateOpen}
          accessToken={accessToken}
          clients={clients.data?.items ?? []}
          initialClientId={filterClientId}
          onCreated={invalidate}
          onDownloadPdf={(id) => downloadPdf.mutate(id)}
          onSend={(id) => {
            send.mutate(id);
            setCreateOpen(false);
          }}
          downloading={downloadPdf.isPending}
          sending={send.isPending}
        />
      ) : null}

      <Dialog open={Boolean(payTarget)} onOpenChange={(o) => !o && setPayTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark {payTarget?.number} paid</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {payTarget
                ? `${money(Number(payTarget.amount), payTarget.currency)} · ${payTarget.client?.name ?? 'Client'}`
                : null}
            </p>
            <div className="space-y-1">
              <Label>Payment method</Label>
              <NativeSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option value="BANK_TRANSFER">Bank transfer</option>
                <option value="CARD">Card</option>
                <option value="CASH">Cash</option>
                <option value="OTHER">Other</option>
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Reference (optional)</Label>
              <Input
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
                placeholder="Transfer ID / check #"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={!payTarget || markPaid.isPending}
              onClick={() => payTarget && markPaid.mutate(payTarget.id)}
            >
              {markPaid.isPending ? 'Saving…' : 'Confirm paid'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
