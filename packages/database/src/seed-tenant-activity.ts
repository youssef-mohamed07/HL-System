import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Seeds demo CRM timeline activities for the primary client (idempotent).
 */
export async function seedTenantActivity(
  tx: Tx,
  tenantId: string,
  ownerId?: string,
): Promise<void> {
  if (!ownerId) return;

  const client = await tx.crmClient.findFirst({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  if (!client) return;

  const demos: Array<{
    title: string;
    type: 'NOTE' | 'CALL' | 'EMAIL' | 'MEETING' | 'STATUS_CHANGE' | 'FILE_UPLOAD';
    body: string;
    hoursAgo: number;
  }> = [
    {
      title: 'Kickoff call completed',
      type: 'CALL',
      body: 'Aligned on Q3 deliverables and approval cadence.',
      hoursAgo: 72,
    },
    {
      title: 'Brand assets uploaded',
      type: 'FILE_UPLOAD',
      body: 'Logo pack and guidelines shared in Brand Assets.',
      hoursAgo: 48,
    },
    {
      title: 'Follow-up email sent',
      type: 'EMAIL',
      body: 'Shared milestone plan and review windows.',
      hoursAgo: 30,
    },
    {
      title: 'Account moved to Active',
      type: 'STATUS_CHANGE',
      body: 'Client onboarded and portal access enabled.',
      hoursAgo: 20,
    },
    {
      title: 'Weekly sync note',
      type: 'NOTE',
      body: 'Client approved homepage direction; waiting on photography brief.',
      hoursAgo: 6,
    },
  ];

  for (const demo of demos) {
    const existing = await tx.crmActivity.findFirst({
      where: { tenantId, clientId: client.id, title: demo.title, deletedAt: null },
    });
    if (existing) continue;
    await tx.crmActivity.create({
      data: {
        tenantId,
        clientId: client.id,
        type: demo.type,
        title: demo.title,
        body: demo.body,
        occurredAt: new Date(Date.now() - demo.hoursAgo * 60 * 60 * 1000),
        createdById: ownerId,
        updatedById: ownerId,
        metadata: { seed: true },
      },
    });
  }
}
