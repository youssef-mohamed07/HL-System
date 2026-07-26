'use client';

import type { ReactNode } from 'react';
import { EntityHeader } from './entity-header';

export interface ResourceDetailsLayoutProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Optional meta row under the header (status, owner, etc.). */
  meta?: ReactNode;
  children: ReactNode;
}

/**
 * Detail page shell for future CRM entity pages.
 * Composes EntityHeader + optional meta + content (typically DetailsTabs).
 */
export function ResourceDetailsLayout({
  title,
  description,
  actions,
  meta,
  children,
}: ResourceDetailsLayoutProps) {
  return (
    <div className="space-y-6">
      <EntityHeader title={title} description={description} actions={actions} />
      {meta ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {meta}
        </div>
      ) : null}
      {children}
    </div>
  );
}
