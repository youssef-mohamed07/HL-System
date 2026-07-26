'use client';

import { Badge } from '@hl/ui';
import type { CapacityMember } from './types';

export function CapacityPanel({
  members,
  summary,
}: {
  members: CapacityMember[];
  summary: Record<string, number>;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-border/70 p-4">
      <div>
        <h3 className="text-sm font-semibold">Team capacity</h3>
        <p className="text-xs text-muted-foreground">
          Availability, workload, and leave across the selected range.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: 'Headcount', value: summary.headcount ?? 0 },
          { label: 'Available', value: summary.available ?? 0 },
          { label: 'On leave', value: summary.onLeave ?? 0 },
          { label: 'Overloaded', value: summary.overloaded ?? 0 },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl bg-muted/50 px-3 py-2">
            <p className="text-[11px] text-muted-foreground">{stat.label}</p>
            <p className="text-lg font-semibold">{stat.value}</p>
          </div>
        ))}
      </div>
      <div className="space-y-2">
        {members.map((m) => (
          <div
            key={m.userId}
            className="flex items-center justify-between gap-3 rounded-xl border border-border/50 px-3 py-2"
          >
            <div>
              <p className="text-sm font-medium">{m.name}</p>
              <p className="text-[11px] text-muted-foreground">
                {m.taskCount} tasks · {m.meetingCount} meetings · {m.leaveDays} leave days
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={m.loadScore >= 8 ? 'destructive' : 'outline'}>
                Load {m.loadScore}
              </Badge>
              <Badge variant={m.available ? 'default' : 'secondary'}>
                {m.available ? 'Available' : 'Unavailable'}
              </Badge>
            </div>
          </div>
        ))}
        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No team members in range.</p>
        ) : null}
      </div>
    </div>
  );
}
