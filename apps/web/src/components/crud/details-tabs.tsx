'use client';

import type { ReactNode } from 'react';
import { cn } from '@hl/ui';

export interface DetailsTab {
  id: string;
  label: string;
  content: ReactNode;
}

export interface DetailsTabsProps {
  tabs: DetailsTab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  className?: string;
}

export function DetailsTabs({ tabs, activeTab, onTabChange, className }: DetailsTabsProps) {
  const active = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex flex-wrap gap-1 border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={cn(
              'px-4 py-2 text-sm font-medium transition-colors',
              tab.id === active?.id
                ? 'border-b-2 border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div>{active?.content}</div>
    </div>
  );
}
