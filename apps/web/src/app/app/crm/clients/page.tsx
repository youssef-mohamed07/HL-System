'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  NativeSelect,
  Textarea,
} from '@hl/ui';
import { Download, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { ResourceTable } from '@/components/os/data-table';
import { useUiStore } from '@/stores/ui-store';

const STATUSES = [
  'LEAD',
  'QUALIFIED',
  'PROPOSAL_SENT',
  'NEGOTIATION',
  'ACTIVE',
  'ON_HOLD',
  'COMPLETED',
  'LOST',
  'ARCHIVED',
];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

type ClientRow = {
  id: string;
  name: string;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  status: string;
  priority: string;
  source?: string | null;
  accountManager?: { firstName?: string; lastName?: string } | null;
  _count?: { contacts: number; deals: number };
};

const schema = z.object({
  name: z.string().min(2, 'Name is required'),
  companyName: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  industry: z.string().optional(),
  status: z.string(),
  priority: z.string(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function CrmClientsPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const qc = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');

  const query = useQuery({
    queryKey: ['crm-clients', status, priority, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => {
      const params = new URLSearchParams({ page: '1', limit: '100' });
      if (status) params.set('status', status);
      if (priority) params.set('priority', priority);
      return apiFetch<Paginated<ClientRow>>(`/crm/clients?${params}`, {
        accessToken: accessToken!,
      });
    },
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      companyName: '',
      email: '',
      phone: '',
      industry: '',
      status: 'LEAD',
      priority: 'MEDIUM',
      notes: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiFetch('/crm/clients', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify(
          Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '')),
        ),
      }),
    onSuccess: () => {
      setOpen(false);
      form.reset();
      qc.invalidateQueries({ queryKey: ['crm-clients'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      apiFetch('/crm/clients/bulk', {
        method: 'DELETE',
        accessToken: accessToken!,
        body: JSON.stringify({ ids: selected }),
      }),
    onSuccess: () => {
      setSelected([]);
      qc.invalidateQueries({ queryKey: ['crm-clients'] });
    },
  });

  const exportCsv = async () => {
    const csv = await apiFetch<string>('/crm/clients/export', { accessToken: accessToken! });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clients.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = useMemo<ColumnDef<ClientRow, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Client',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.companyName || row.original.email || '—'}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ getValue }) => {
          const status = String(getValue());
          const tone =
            status === 'ACTIVE'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : status === 'LOST' || status === 'ARCHIVED'
                ? 'border-slate-200 bg-slate-50 text-slate-600'
                : status === 'NEGOTIATION' || status === 'PROPOSAL_SENT'
                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-sky-200 bg-sky-50 text-sky-700';
          return (
            <Badge variant="outline" className={tone}>
              {status.replaceAll('_', ' ')}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'priority',
        header: 'Priority',
        cell: ({ getValue }) => {
          const priority = String(getValue());
          const tone =
            priority === 'URGENT' || priority === 'HIGH'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : priority === 'LOW'
                ? 'border-slate-200 bg-slate-50 text-slate-600'
                : 'border-amber-200 bg-amber-50 text-amber-700';
          return (
            <Badge variant="outline" className={tone}>
              {priority}
            </Badge>
          );
        },
      },
      {
        id: 'am',
        header: 'Account manager',
        cell: ({ row }) => {
          const am = row.original.accountManager;
          const name = am ? `${am.firstName ?? ''} ${am.lastName ?? ''}`.trim() : '';
          if (!name) return <span className="text-muted-foreground">Unassigned</span>;
          return (
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                {name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <span>{name}</span>
            </div>
          );
        },
      },
      {
        id: 'contacts',
        header: 'Contacts',
        cell: ({ row }) => (
          <span className="inline-flex min-w-[1.75rem] justify-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
            {row.original._count?.contacts ?? 0}
          </span>
        ),
      },
      {
        id: 'deals',
        header: 'Deals',
        cell: ({ row }) => (
          <span className="inline-flex min-w-[1.75rem] justify-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
            {row.original._count?.deals ?? 0}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Clients"
        description="Lightweight client records feeding projects, meetings, and deliverables."
        actions={
          <>
            <Button variant="outline" onClick={() => setCommandOpen(true)}>
              Search
            </Button>
            <Button variant="outline" onClick={() => void exportCsv()}>
              <Download className="h-4 w-4" />
              Export
            </Button>
            <Button
              onClick={() => {
                form.reset();
                setOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New client
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        <NativeSelect
          className="w-[180px]"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          className="w-[160px]"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
        >
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </NativeSelect>
        {selected.length > 0 ? (
          <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate()}>
            <Trash2 className="h-4 w-4" />
            Delete ({selected.length})
          </Button>
        ) : null}
      </div>

      <ResourceTable
        columns={columns}
        data={query.data?.items ?? []}
        loading={query.isLoading}
        searchKey="name"
        searchPlaceholder="Search clients…"
        getRowId={(row) => row.id}
        onSelectionChange={setSelected}
        onRowClick={(row) => router.push(`/app/clients/${row.id}`)}
        emptyTitle="No clients yet"
        emptyDescription="Create your first client to start the agency workflow."
        pageSize={12}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New client</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              className="space-y-4"
              onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Client name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="industry"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Industry</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <FormControl>
                        <NativeSelect {...field}>
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </NativeSelect>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priority</FormLabel>
                      <FormControl>
                        <NativeSelect {...field}>
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </NativeSelect>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea rows={3} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {createMutation.error ? (
                <p className="text-sm text-destructive">
                  {(createMutation.error as Error).message}
                </p>
              ) : null}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating…' : 'Create client'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
