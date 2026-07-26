'use client';

import type { ReactNode } from 'react';
import { Button } from '@hl/ui';

export interface FilterDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  children: ReactNode;
  onClear?: () => void;
  onApply?: () => void;
}

/**
 * Side filter panel for advanced filters.
 * Phase 2 status filtering stays inline in SearchToolbar; this is for CRM+.
 */
export function FilterDrawer({
  open,
  onOpenChange,
  title = 'Filters',
  children,
  onClear,
  onApply,
}: FilterDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/40"
        aria-label="Close filters"
        onClick={() => onOpenChange(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
          <h2 className="text-lg font-semibold text-foreground">{title}</h2>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex justify-end gap-2 border-t border-border/60 px-5 py-4">
          {onClear ? (
            <Button variant="outline" onClick={onClear}>
              Clear
            </Button>
          ) : null}
          <Button
            onClick={() => {
              onApply?.();
              onOpenChange(false);
            }}
          >
            Apply
          </Button>
        </div>
      </aside>
    </div>
  );
}
