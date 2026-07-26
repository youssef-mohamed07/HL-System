'use client';

import { Badge } from '@hl/ui';
import { ResourceCrud } from '@/components/resource-crud';

export default function PositionsPage() {
  return (
    <ResourceCrud
      title="Positions"
      description="Talent titles used on employee profiles. Administrative settings only."
      resourcePath="/positions"
      queryKey="positions"
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'key', label: 'Key' },
        {
          key: 'isSystem',
          label: 'System',
          render: (row) => (row.isSystem ? 'Yes' : 'No'),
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
        { name: 'status', label: 'Status', type: 'status' },
      ]}
    />
  );
}
