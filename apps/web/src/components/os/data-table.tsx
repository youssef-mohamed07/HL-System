'use client';

import { useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import {
  Button,
  Checkbox,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  Input,
  cn,
} from '@hl/ui';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Columns3,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import { EmptyState } from '@/components/os/empty-state';
import { LoadingSkeleton } from '@/components/os/loading-skeleton';

export type { ColumnDef };

export function ResourceTable<T>({
  columns,
  data,
  loading,
  searchKey,
  searchPlaceholder = 'Search…',
  onRowClick,
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'Create your first record to get started.',
  toolbar,
  getRowId,
  onSelectionChange,
  pageSize = 10,
  enableSelection = true,
}: {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  loading?: boolean;
  searchKey?: keyof T & string;
  searchPlaceholder?: string;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbar?: React.ReactNode;
  getRowId?: (row: T) => string;
  onSelectionChange?: (ids: string[]) => void;
  pageSize?: number;
  enableSelection?: boolean;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnSizing, setColumnSizing] = useState({});

  const tableColumns = useMemo<ColumnDef<T, unknown>[]>(() => {
    if (!enableSelection) return columns;
    return [
      {
        id: 'select',
        size: 48,
        enableHiding: false,
        enableResizing: false,
        header: ({ table }) => (
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && 'indeterminate')
            }
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(v) => row.toggleSelected(!!v)}
            aria-label="Select row"
            onClick={(e) => e.stopPropagation()}
          />
        ),
      },
      ...columns,
    ];
  }, [columns, enableSelection]);

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: { sorting, globalFilter, columnVisibility, rowSelection, columnSizing },
    enableColumnResizing: true,
    columnResizeMode: 'onChange',
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: (updater) => {
      setRowSelection((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (onSelectionChange) {
          const ids = Object.entries(next)
            .filter(([, v]) => v)
            .map(([k]) => k);
          queueMicrotask(() => onSelectionChange(ids));
        }
        return next;
      });
    },
    onColumnSizingChange: setColumnSizing,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getRowId: getRowId ? (row) => getRowId(row) : undefined,
    initialState: { pagination: { pageSize } },
    globalFilterFn: (row, _columnId, filter) => {
      const q = String(filter).toLowerCase();
      if (!q) return true;
      if (searchKey) {
        return String(row.original[searchKey] ?? '')
          .toLowerCase()
          .includes(q);
      }
      return JSON.stringify(row.original).toLowerCase().includes(q);
    },
  });

  const selectedCount = table.getFilteredSelectedRowModel().rows.length;
  const filteredCount = table.getFilteredRowModel().rows.length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-card/70 p-2.5 shadow-sm glass">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-10 border-0 bg-muted/50 pl-9 shadow-none focus-visible:ring-1"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-10 gap-2">
              <Columns3 className="h-4 w-4" />
              Columns
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {table
              .getAllColumns()
              .filter((c) => c.getCanHide())
              .map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={column.getIsVisible()}
                  onCheckedChange={(v) => column.toggleVisibility(!!v)}
                  className="capitalize"
                >
                  {column.id}
                </DropdownMenuCheckboxItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {toolbar}
      </div>

      <div className="overflow-hidden rounded-[22px] border border-border/70 bg-card shadow-premium">
        {loading ? (
          <div className="p-2">
            <LoadingSkeleton rows={6} />
          </div>
        ) : table.getRowModel().rows.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id} className="border-b border-border bg-muted/55">
                    {hg.headers.map((header) => {
                      const sorted = header.column.getIsSorted();
                      return (
                        <th
                          key={header.id}
                          className="relative h-12 px-4 text-left align-middle first:pl-5 last:pr-5"
                          style={{ width: header.getSize() }}
                        >
                          {header.isPlaceholder ? null : (
                            <button
                              type="button"
                              className={cn(
                                'inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground transition-colors',
                                header.column.getCanSort() && 'hover:text-foreground',
                                sorted && 'text-foreground',
                              )}
                              onClick={header.column.getToggleSortingHandler()}
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {header.column.getCanSort() ? (
                                sorted === 'asc' ? (
                                  <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                ) : sorted === 'desc' ? (
                                  <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                ) : (
                                  <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
                                )
                              ) : null}
                            </button>
                          )}
                          {header.column.getCanResize() ? (
                            <div
                              onMouseDown={header.getResizeHandler()}
                              onTouchStart={header.getResizeHandler()}
                              className={cn(
                                'absolute right-0 top-2 h-8 w-1 cursor-col-resize touch-none select-none rounded-full bg-transparent hover:bg-primary/40',
                                header.column.getIsResizing() && 'bg-primary',
                              )}
                            />
                          ) : null}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={cn(
                      'border-b border-border/50 transition-colors last:border-0',
                      idx % 2 === 1 && 'bg-muted/25',
                      row.getIsSelected() && 'bg-primary/[0.06]',
                      onRowClick && 'cursor-pointer hover:bg-primary/[0.04]',
                    )}
                    onClick={() => onRowClick?.(row.original)}
                  >
                    {row.getVisibleCells().map((cell, cellIdx) => (
                      <td
                        key={cell.id}
                        className={cn(
                          'px-4 py-3.5 align-middle text-muted-foreground first:pl-5 last:pr-5',
                          cellIdx === (enableSelection ? 1 : 0) && 'font-medium text-foreground',
                        )}
                        style={{ width: cell.column.getSize() }}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/60 px-4 py-2.5 text-sm text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">{selectedCount}</span> selected ·{' '}
          <span className="font-medium text-foreground">{filteredCount}</span> rows
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft className="h-4 w-4" />
            Prev
          </Button>
          <span className="min-w-[7rem] text-center text-xs font-medium">
            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount() || 1}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Alias for checklist naming */
export const DataTable = ResourceTable;
