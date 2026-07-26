'use client';

import { Badge } from '@hl/ui';
import { ResourceCrud } from '@/components/resource-crud';

export default function BusinessUnitsPage() {
  return (
    <ResourceCrud
      title="Organization"
      description="Business units for internal structure. Kept in Settings — not part of daily agency ops."
      resourcePath="/business-units"
      queryKey="business-units"
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'key', label: 'Key' },
        {
          key: 'status',
          label: 'Status',
          render: (row) => <Badge>{String(row.status)}</Badge>,
        },
      ]}
      fields={[
        { name: 'name', label: 'Name', required: true },
        { name: 'key', label: 'Key', placeholder: 'auto from name if empty' },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'status', label: 'Status', type: 'status' },
      ]}
    />
  );
}
