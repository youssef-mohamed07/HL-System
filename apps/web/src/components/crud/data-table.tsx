'use client';

import type { ReactNode } from 'react';
import { Badge, Button, Checkbox, cn } from '@hl/ui';
import { EmptyState } from '@/components/os/empty-state';
import { LoadingSkeleton } from '@/components/os/loading-skeleton';

export interface DataTableColumn<T extends Record<string, unknown> = Record<string, unknown>> {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
}

export interface DataTableProps<T extends Record<string, unknown> = Record<string, unknown>> {
  columns: Array<DataTableColumn<T>>;
  rows: T[];
  loading?: boolean;
  selectedIds?: string[];
  onSelectedIdsChange?: (ids: string[]) => void;
  onEdit?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  onEmptyAction?: () => void;
  page?: number;
  totalPages?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  getRowId?: (row: T) => string;
  showSelection?: boolean;
  showActions?: boolean;
}

export function DataTable<T extends Record<string, unknown> = Record<string, unknown>>({
  columns,
  rows,
  loading = false,
  selectedIds = [],
  onSelectedIdsChange,
  onEdit,
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'Create your first record to get started.',
  onEmptyAction,
  page = 1,
  totalPages = 1,
  total = 0,
  onPageChange,
  getRowId = (row) => String(row.id),
  showSelection = true,
  showActions = true,
}: DataTableProps<T>) {
  const allSelected = rows.length > 0 && selectedIds.length === rows.length;

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-[22px] border border-border/70 bg-card shadow-premium">
        {loading ? (
          <div className="p-2">
            <LoadingSkeleton rows={5} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            actionLabel={onEmptyAction ? 'Create' : undefined}
            onAction={onEmptyAction}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/55">
                  {showSelection && onSelectedIdsChange ? (
                    <th className="w-12 px-4 py-3.5 first:pl-5">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={(checked) => {
                          onSelectedIdsChange(checked ? rows.map((row) => getRowId(row)) : []);
                        }}
                      />
                    </th>
                  ) : null}
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className="px-4 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground first:pl-5 last:pr-5"
                    >
                      {col.label}
                    </th>
                  ))}
                  {showActions ? (
                    <th className="px-4 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground last:pr-5">
                      Actions
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => {
                  const id = getRowId(row);
                  const selected = selectedIds.includes(id);
                  return (
                    <tr
                      key={id}
                      className={cn(
                        'border-b border-border/50 transition-colors last:border-0',
                        idx % 2 === 1 && 'bg-muted/25',
                        selected && 'bg-primary/[0.06]',
                        'hover:bg-primary/[0.04]',
                      )}
                    >
                      {showSelection && onSelectedIdsChange ? (
                        <td className="px-4 py-3.5 first:pl-5">
                          <Checkbox
                            checked={selected}
                            onCheckedChange={(checked) => {
                              onSelectedIdsChange(
                                checked
                                  ? [...selectedIds, id]
                                  : selectedIds.filter((x) => x !== id),
                              );
                            }}
                          />
                        </td>
                      ) : null}
                      {columns.map((col, colIdx) => (
                        <td
                          key={col.key}
                          className={cn(
                            'px-4 py-3.5 text-muted-foreground first:pl-5 last:pr-5',
                            colIdx === 0 && 'font-medium text-foreground',
                          )}
                        >
                          {col.render ? (
                            col.render(row)
                          ) : col.key === 'status' ? (
                            <Badge variant="secondary">{String(row.status ?? '—')}</Badge>
                          ) : (
                            String(row[col.key] ?? '—')
                          )}
                        </td>
                      ))}
                      {showActions ? (
                        <td className="px-4 py-3.5 text-right last:pr-5">
                          {onEdit ? (
                            <Button variant="ghost" size="sm" onClick={() => onEdit(row)}>
                              Edit
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {(totalPages > 1 && onPageChange) || total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/60 px-4 py-2.5 text-sm text-muted-foreground">
          <p>
            {total > 0 ? (
              <>
                <span className="font-medium text-foreground">{total}</span> total
                {totalPages > 1 ? (
                  <>
                    {' '}
                    · Page <span className="font-medium text-foreground">{page}</span> of{' '}
                    <span className="font-medium text-foreground">{totalPages}</span>
                  </>
                ) : null}
              </>
            ) : (
              <>
                Page {page} of {totalPages}
              </>
            )}
          </p>
          {totalPages > 1 && onPageChange ? (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
