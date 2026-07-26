'use client';

import { Badge } from '@hl/ui';
import { ResourceCrud } from '@/components/resource-crud';

export default function ServicesPage() {
  return (
    <ResourceCrud
      title="Services"
      description="Service catalog used on projects. Administrative — configure here, operate from Projects."
      resourcePath="/services"
      queryKey="tenant-services"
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
        { name: 'key', label: 'Key' },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'status', label: 'Status', type: 'status' },
      ]}
    />
  );
}
