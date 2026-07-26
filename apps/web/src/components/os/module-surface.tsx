'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight, Construction, Handshake, Users, Video } from 'lucide-react';
import { Button } from '@hl/ui';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard } from '@/components/os/stats-card';

const LIVE_LINKS = [
  {
    href: '/app/clients',
    label: 'Clients',
    description: 'Full CRM records, contacts, and activity timeline.',
    icon: Users,
  },
  {
    href: '/app/crm/deals',
    label: 'Deals pipeline',
    description: 'Kanban board with live stages and amounts.',
    icon: Handshake,
  },
  {
    href: '/app/meetings',
    label: 'Meetings',
    description: 'Upcoming calls and follow-ups from the database.',
    icon: Video,
  },
];

export function ModuleSurface({
  title,
  description,
  icon: Icon = Construction,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
  moduleKey?: string;
  stats?: Array<{ label: string; value: string | number }>;
}) {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Coming soon"
        title={title}
        description={description}
        actions={
          <Button asChild variant="outline">
            <Link href="/app/clients">
              Go to live CRM
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      <MetricCard title="Not wired to the API yet" delay={0.05}>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600">
            <Icon className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              This screen is a placeholder for a future module.
            </p>
            <p className="max-w-xl text-sm text-muted-foreground">
              HighLevel Phase 2 ships Auth, Tenancy, RBAC, Storage, Organization, and CRM. Projects,
              tasks, and deliverables are planned next — use the live CRM modules below for real
              data.
            </p>
          </div>
        </div>
      </MetricCard>

      <div className="grid gap-4 md:grid-cols-3">
        {LIVE_LINKS.map((item, i) => {
          const ItemIcon = item.icon;
          return (
            <MetricCard key={item.href} title={item.label} delay={0.08 + i * 0.04}>
              <p className="mb-4 text-sm text-muted-foreground">{item.description}</p>
              <Button asChild variant="outline" size="sm" className="w-full justify-between">
                <Link href={item.href}>
                  <span className="inline-flex items-center gap-2">
                    <ItemIcon className="h-4 w-4" />
                    Open
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </MetricCard>
          );
        })}
      </div>
    </div>
  );
}
