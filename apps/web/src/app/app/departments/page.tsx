'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@hl/ui';
import { ResourceCrud } from '@/components/resource-crud';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';

export default function DepartmentsPage() {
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
    () =>
      (units.data?.items ?? []).map((u) => ({
        value: u.id,
        label: u.name,
      })),
    [units.data],
  );

  return (
    <ResourceCrud
      title="Departments"
      description="Reporting structure for the agency. Lives in Settings, not the main operating nav."
      resourcePath="/departments"
      queryKey="departments"
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'key', label: 'Key' },
        {
          key: 'businessUnit',
          label: 'Business Unit',
          render: (row) => {
            const bu = row.businessUnit as { name?: string } | null;
            return bu?.name ?? '—';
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
        { name: 'key', label: 'Key' },
        { name: 'description', label: 'Description', type: 'textarea' },
        {
          name: 'businessUnitId',
          label: 'Business Unit',
          type: 'select',
          options: [{ value: '', label: 'None' }, ...buOptions],
        },
        { name: 'status', label: 'Status', type: 'status' },
      ]}
      mapRowToForm={(row) => ({
        name: String(row.name ?? ''),
        key: String(row.key ?? ''),
        description: String(row.description ?? ''),
        businessUnitId: String(row.businessUnitId ?? ''),
        status: String(row.status ?? 'ACTIVE'),
      })}
      mapFormToPayload={(form) => ({
        name: form.name,
        key: form.key || undefined,
        description: form.description || undefined,
        businessUnitId: form.businessUnitId || undefined,
        status: form.status,
      })}
    />
  );
}
