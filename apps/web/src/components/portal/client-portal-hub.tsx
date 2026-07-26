'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button } from '@hl/ui';
import {
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  CreditCard,
  FileText,
  Inbox,
  LifeBuoy,
  Package,
  ScrollText,
  ArrowRight,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';

type PortalSummary = {
  client: { id: string; name: string; email?: string | null; status?: string } | null;
  counts: {
    briefs: number;
    approvalsWaiting: number;
    openTickets: number;
    invoicesOpen: number;
    invoicesOverdue: number;
    invoicesPaid: number;
    upcomingMeetings: number;
    conversations: number;
    upcomingContent: number;
    reports: number;
    activeProjects: number;
  };
  paymentStatus: { openAmount: number; paidAmount: number; currency: string };
  upcomingMeetings: Array<{ id: string; title: string; startsAt: string; endsAt?: string | null }>;
  recentInvoices: Array<{
    id: string;
    number: string;
    status: string;
    amount: string | number;
    currency: string;
    dueDate?: string | null;
  }>;
  links: Array<{ key: string; label: string; href: string }>;
};

const TILES: Array<{
  key: keyof PortalSummary['counts'] | 'payment';
  label: string;
  href: string;
  icon: typeof ScrollText;
  hint: string;
}> = [
  { key: 'briefs', label: 'Briefs', href: '/app/briefs', icon: ScrollText, hint: 'Submit & track' },
  {
    key: 'approvalsWaiting',
    label: 'Approvals',
    href: '/app/approvals',
    icon: ClipboardCheck,
    hint: 'Waiting on you',
  },
  {
    key: 'openTickets',
    label: 'Help Desk',
    href: '/app/support',
    icon: LifeBuoy,
    hint: 'Open tickets',
  },
  {
    key: 'invoicesOpen',
    label: 'Invoices',
    href: '/app/finance',
    icon: CreditCard,
    hint: 'Payment status',
  },
  {
    key: 'reports',
    label: 'Reports',
    href: '/app/reports',
    icon: FileText,
    hint: 'Shared reports',
  },
  {
    key: 'upcomingMeetings',
    label: 'Meetings',
    href: '/app/calendar',
    icon: CalendarDays,
    hint: 'Upcoming',
  },
  {
    key: 'conversations',
    label: 'Messages',
    href: '/app/inbox',
    icon: Inbox,
    hint: 'Conversations',
  },
  {
    key: 'upcomingContent',
    label: 'Content',
    href: '/app/content-calendar',
    icon: CalendarRange,
    hint: 'Next 30 days',
  },
  {
    key: 'activeProjects',
    label: 'Progress',
    href: '/app/progress',
    icon: Package,
    hint: 'Active projects',
  },
];

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function ClientPortalHub() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const firstName = useAuthStore((s) => s.user?.firstName);

  const summary = useQuery({
    queryKey: ['portal-summary', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<PortalSummary>('/portal/summary', { accessToken: accessToken! }),
  });

  const data = summary.data;
  const counts = data?.counts;
  const payment = data?.paymentStatus;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Client portal"
        title={
          data?.client?.name ? `${data.client.name}` : `Welcome${firstName ? `, ${firstName}` : ''}`
        }
        description="Briefs, approvals, tickets, invoices, reports, meetings, and messages — in one place."
        actions={
          <Button asChild variant="outline">
            <Link href="/app/progress">
              View progress
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Awaiting approval" value={counts?.approvalsWaiting ?? '—'} />
        <StatsCard label="Open tickets" value={counts?.openTickets ?? '—'} delay={0.04} />
        <StatsCard label="Unpaid invoices" value={counts?.invoicesOpen ?? '—'} delay={0.08} />
        <StatsCard
          label="Balance due"
          value={payment ? money(payment.openAmount, payment.currency) : '—'}
          delay={0.12}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TILES.map((tile) => {
          const Icon = tile.icon;
          const value = counts ? counts[tile.key as keyof typeof counts] : undefined;
          return (
            <Link
              key={tile.key}
              href={tile.href}
              className="group flex items-start gap-3 rounded-2xl border border-border/70 bg-background/60 p-4 transition hover:border-primary/40 hover:bg-muted/40"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-foreground">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{tile.label}</span>
                  <Badge variant="secondary">{value ?? '—'}</Badge>
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{tile.hint}</span>
              </span>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <MetricCard
          title="Upcoming meetings"
          action={
            <Link href="/app/calendar" className="text-xs font-medium text-primary">
              Calendar
            </Link>
          }
        >
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border">
            {(data?.upcomingMeetings ?? []).map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{m.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{formatWhen(m.startsAt)}</p>
                </div>
              </div>
            ))}
            {!data?.upcomingMeetings?.length ? (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No meetings scheduled.
              </p>
            ) : null}
          </div>
        </MetricCard>

        <MetricCard
          title="Payment status"
          action={
            <Link href="/app/finance" className="text-xs font-medium text-primary">
              All invoices
            </Link>
          }
        >
          <div className="mb-3 flex gap-4 px-1 text-xs text-muted-foreground">
            <span>Paid: {payment ? money(payment.paidAmount, payment.currency) : '—'}</span>
            <span>Open: {payment ? money(payment.openAmount, payment.currency) : '—'}</span>
          </div>
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border">
            {(data?.recentInvoices ?? []).map((inv) => (
              <div key={inv.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{inv.number}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {money(Number(inv.amount), inv.currency)}
                  </p>
                </div>
                <Badge variant="secondary">{inv.status}</Badge>
              </div>
            ))}
            {!data?.recentInvoices?.length ? (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No invoices yet.
              </p>
            ) : null}
          </div>
        </MetricCard>
      </div>
    </div>
  );
}
