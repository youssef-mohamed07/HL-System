'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@hl/ui';
import { ResourceCrud } from '@/components/resource-crud';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';

export default function ClientWorkspacesPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const units = useQuery({
    queryKey: ['business-units-options'],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/business-units?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const buOptions = useMemo(
    () => [
      { value: '', label: 'None' },
      ...(units.data?.items ?? []).map((u) => ({ value: u.id, label: u.name })),
    ],
    [units.data],
  );

  return (
    <ResourceCrud
      title="Client Workspaces"
      description="Lightweight client shells — CRM will extend these later. Not a CRM module."
      resourcePath="/client-workspaces"
      queryKey="client-workspaces"
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'company', label: 'Company' },
        {
          key: 'businessUnit',
          label: 'Business Unit',
          render: (row) => {
            const bu = row.businessUnit as { name?: string } | null;
            return bu?.name ?? '—';
          },
        },
        {
          key: 'primaryAccountManager',
          label: 'Account Manager',
          render: (row) => {
            const am = row.primaryAccountManager as {
              firstName?: string;
              lastName?: string;
            } | null;
            return am ? `${am.firstName ?? ''} ${am.lastName ?? ''}`.trim() || '—' : '—';
          },
        },
        {
          key: 'status',
          label: 'Status',
          render: (row) => <Badge>{String(row.status)}</Badge>,
        },
      ]}
      fields={[
        { name: 'name', label: 'Name', required: true },
        { name: 'company', label: 'Company' },
        { name: 'logoUrl', label: 'Logo URL' },
        {
          name: 'businessUnitId',
          label: 'Primary Business Unit',
          type: 'select',
          options: buOptions,
        },
        { name: 'timezone', label: 'Timezone', placeholder: 'UTC' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
        { name: 'status', label: 'Status', type: 'status' },
      ]}
      mapRowToForm={(row) => ({
        name: String(row.name ?? ''),
        company: String(row.company ?? ''),
        logoUrl: String(row.logoUrl ?? ''),
        businessUnitId: String(row.businessUnitId ?? ''),
        timezone: String(row.timezone ?? 'UTC'),
        notes: String(row.notes ?? ''),
        status: String(row.status ?? 'ACTIVE'),
      })}
      mapFormToPayload={(form) => ({
        name: form.name,
        company: form.company || undefined,
        logoUrl: form.logoUrl || undefined,
        businessUnitId: form.businessUnitId || undefined,
        timezone: form.timezone || 'UTC',
        notes: form.notes || undefined,
        status: form.status,
      })}
    />
  );
}
