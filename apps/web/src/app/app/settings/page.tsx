'use client';

import Link from 'next/link';
import { Settings } from 'lucide-react';
import { PageHeader } from '@/components/os/page-header';
import { getNavGroups } from '@/lib/navigation';

const settingsGroup = getNavGroups('TENANT_ADMIN').find((g) => g.id === 'settings');
const items = (settingsGroup?.items ?? []).filter((i) => i.href !== '/app/settings');

export default function SettingsOverviewPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Settings"
        title="Company settings"
        description="Administrative settings live here — never in the daily operating navigation."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group flex items-start gap-3 rounded-[20px] border border-border/70 bg-card/80 px-4 py-4 shadow-premium transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-primary/5"
            >
              <span className="rounded-2xl bg-primary/10 p-2.5 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">{item.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Configure {item.label.toLowerCase()}
                </p>
              </div>
            </Link>
          );
        })}
        {!items.length ? (
          <div className="col-span-full flex items-center gap-3 rounded-[20px] border border-dashed border-border p-8 text-muted-foreground">
            <Settings className="h-5 w-5" />
            No settings available for this role.
          </div>
        ) : null}
      </div>
    </div>
  );
}
