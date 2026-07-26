'use client';

import type { ReactNode } from 'react';
import { Input, NativeSelect } from '@hl/ui';

export interface SearchToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  status?: string;
  onStatusChange?: (value: string) => void;
  showStatusFilter?: boolean;
  trailing?: ReactNode;
}

export function SearchToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Search…',
  status = '',
  onStatusChange,
  showStatusFilter = true,
  trailing,
}: SearchToolbarProps) {
  return (
    <div className="flex flex-wrap gap-3">
      <Input
        className="max-w-xs"
        placeholder={searchPlaceholder}
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      {showStatusFilter && onStatusChange ? (
        <NativeSelect
          className="max-w-[160px]"
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="ARCHIVED">Archived</option>
        </NativeSelect>
      ) : null}
      {trailing}
    </div>
  );
}
