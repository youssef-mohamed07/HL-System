'use client';

import { ResourceCrud } from '@/components/resource-crud';

export default function CrmCompaniesPage() {
  return (
    <ResourceCrud
      title="Companies"
      description="Parent company records linked to CRM clients."
      resourcePath="/crm/companies"
      queryKey="crm-companies"
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'industry', label: 'Industry' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Phone' },
        { key: 'country', label: 'Country' },
        {
          key: '_count',
          label: 'Clients',
          render: (row) => String((row._count as { clients?: number } | undefined)?.clients ?? 0),
        },
      ]}
      fields={[
        { name: 'name', label: 'Name', required: true },
        { name: 'industry', label: 'Industry' },
        { name: 'website', label: 'Website' },
        { name: 'email', label: 'Email' },
        { name: 'phone', label: 'Phone' },
        { name: 'country', label: 'Country' },
        { name: 'city', label: 'City' },
        { name: 'taxNumber', label: 'Tax number' },
        { name: 'address', label: 'Address', type: 'textarea' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
      emptyTitle="No companies yet"
      emptyDescription="Create a company to group related clients."
    />
  );
}
