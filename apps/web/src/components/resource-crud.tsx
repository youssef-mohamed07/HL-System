'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Badge, Button, Input, Label, NativeSelect, Textarea } from '@hl/ui';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { ConfirmDialog, EntityHeader, FormDrawer } from '@/components/crud';
import { ResourceTable } from '@/components/os/data-table';

export interface FieldConfig {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'select' | 'status';
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
}

interface ResourceCrudProps {
  title: string;
  description: string;
  resourcePath: string;
  queryKey: string;
  columns: Array<{
    key: string;
    label: string;
    render?: (row: Record<string, unknown>) => React.ReactNode;
  }>;
  fields: FieldConfig[];
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  mapFormToPayload?: (values: Record<string, string>) => Record<string, unknown>;
  mapRowToForm?: (row: Record<string, unknown>) => Record<string, string>;
}

export function ResourceCrud({
  title,
  description,
  resourcePath,
  queryKey,
  columns,
  fields,
  searchPlaceholder = 'Search…',
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'Create your first record to get started.',
  mapFormToPayload,
  mapRowToForm,
}: ResourceCrudProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [searchStatus, setSearchStatus] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: [queryKey, searchStatus, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => {
      const params = new URLSearchParams({
        page: '1',
        limit: '100',
        ...(searchStatus ? { status: searchStatus } : {}),
      });
      return apiFetch<Paginated<Record<string, unknown>>>(`${resourcePath}?${params}`, {
        accessToken: accessToken!,
      });
    },
  });

  const defaultForm = useMemo(() => {
    const base: Record<string, string> = {};
    for (const field of fields) {
      base[field.name] = field.type === 'status' ? 'ACTIVE' : '';
    }
    return base;
  }, [fields]);

  useEffect(() => {
    if (!dialogOpen) return;
    if (editing) {
      setForm(
        mapRowToForm
          ? mapRowToForm(editing)
          : {
              ...defaultForm,
              ...Object.fromEntries(
                Object.entries(editing).map(([k, v]) => [k, v == null ? '' : String(v)]),
              ),
            },
      );
    } else {
      setForm(defaultForm);
    }
  }, [dialogOpen, editing, defaultForm, mapRowToForm]);

  const singular = title.endsWith('s') ? title.slice(0, -1) : title;

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = mapFormToPayload ? mapFormToPayload(form) : { ...form };
      if (editing?.id) {
        return apiFetch(`${resourcePath}/${editing.id}`, {
          method: 'PATCH',
          accessToken: accessToken!,
          body: JSON.stringify(payload),
        });
      }
      return apiFetch(resourcePath, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify(payload),
      });
    },
    onSuccess: async () => {
      setDialogOpen(false);
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: [queryKey] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      apiFetch(`${resourcePath}/bulk`, {
        method: 'DELETE',
        accessToken: accessToken!,
        body: JSON.stringify({ ids: selected }),
      }),
    onSuccess: async () => {
      setSelected([]);
      setConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: [queryKey] });
    },
  });

  const tableColumns = useMemo<ColumnDef<Record<string, unknown>, unknown>[]>(
    () =>
      columns.map((col) => ({
        id: col.key,
        accessorKey: col.key,
        header: col.label,
        cell: ({ row }) =>
          col.render ? (
            col.render(row.original)
          ) : col.key === 'status' ? (
            <Badge variant="secondary">{String(row.original.status ?? '—')}</Badge>
          ) : (
            String(row.original[col.key] ?? '—')
          ),
      })),
    [columns],
  );

  const items = query.data?.items ?? [];

  return (
    <div className="space-y-6">
      <EntityHeader
        title={title}
        description={description}
        actions={
          <>
            {selected.length > 0 ? (
              <Button variant="destructive" size="sm" onClick={() => setConfirmOpen(true)}>
                <Trash2 className="h-4 w-4" />
                Delete ({selected.length})
              </Button>
            ) : null}
            <Button
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        <NativeSelect
          className="w-[180px]"
          value={searchStatus}
          onChange={(e) => setSearchStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="ARCHIVED">Archived</option>
        </NativeSelect>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <ResourceTable
        columns={tableColumns}
        data={items}
        loading={query.isLoading}
        searchPlaceholder={searchPlaceholder}
        getRowId={(row) => String(row.id)}
        onSelectionChange={setSelected}
        onRowClick={(row) => {
          setEditing(row);
          setDialogOpen(true);
        }}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        pageSize={10}
        toolbar={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            Quick create
          </Button>
        }
      />

      <FormDrawer
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? `Edit ${singular}` : `Create ${singular}`}
        submitting={saveMutation.isPending}
        mode="drawer"
        onSubmit={() => {
          setError(null);
          saveMutation.mutate();
        }}
      >
        {fields.map((field) => (
          <div key={field.name} className="space-y-1.5">
            <Label htmlFor={field.name}>{field.label}</Label>
            {field.type === 'textarea' ? (
              <Textarea
                id={field.name}
                required={field.required}
                value={form[field.name] ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, [field.name]: e.target.value }))}
              />
            ) : field.type === 'select' || field.type === 'status' ? (
              <NativeSelect
                id={field.name}
                required={field.required}
                value={form[field.name] ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, [field.name]: e.target.value }))}
              >
                {(
                  field.options ?? [
                    { value: 'ACTIVE', label: 'Active' },
                    { value: 'INACTIVE', label: 'Inactive' },
                    { value: 'ARCHIVED', label: 'Archived' },
                  ]
                ).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              <Input
                id={field.name}
                required={field.required}
                placeholder={field.placeholder}
                value={form[field.name] ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, [field.name]: e.target.value }))}
              />
            )}
          </div>
        ))}
      </FormDrawer>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete ${selected.length} item(s)?`}
        description="This soft-deletes the selected records."
        confirmLabel="Delete"
        onConfirm={() => deleteMutation.mutate()}
        confirming={deleteMutation.isPending}
      />
    </div>
  );
}
