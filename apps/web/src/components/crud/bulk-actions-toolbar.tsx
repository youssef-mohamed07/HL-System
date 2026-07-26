'use client';

import type { ReactNode } from 'react';
import { Button } from '@hl/ui';

export interface BulkActionsToolbarProps {
  selectedCount: number;
  onDelete?: () => void;
  deleteLabel?: string;
  extraActions?: ReactNode;
}

export function BulkActionsToolbar({
  selectedCount,
  onDelete,
  deleteLabel,
  extraActions,
}: BulkActionsToolbarProps) {
  if (selectedCount <= 0) return null;

  return (
    <>
      {extraActions}
      {onDelete ? (
        <Button variant="destructive" onClick={onDelete}>
          {deleteLabel ?? `Delete (${selectedCount})`}
        </Button>
      ) : null}
    </>
  );
}
