import type { Prisma } from '@prisma/client';
import { BRIEF_TEMPLATE_CATALOG } from '@hl/shared';

type Tx = Prisma.TransactionClient;

/**
 * Seeds the six brief templates + a demo submitted brief (idempotent).
 */
export async function seedTenantBriefs(tx: Tx, tenantId: string, ownerId?: string): Promise<void> {
  for (const def of BRIEF_TEMPLATE_CATALOG) {
    const existing = await tx.briefTemplate.findFirst({
      where: { tenantId, serviceKey: def.serviceKey, deletedAt: null },
    });
    const data = {
      name: def.name,
      schemaJson: { fields: def.fields },
      taskBlueprint: def.taskBlueprint,
    };
    if (!existing) {
      await tx.briefTemplate.create({
        data: { tenantId, serviceKey: def.serviceKey, ...data },
      });
    } else {
      await tx.briefTemplate.update({
        where: { id: existing.id },
        data,
      });
    }
  }

  if (!ownerId) return;

  const client = await tx.crmClient.findFirst({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  const template = await tx.briefTemplate.findFirst({
    where: { tenantId, serviceKey: 'social_media', deletedAt: null },
  });
  if (!client || !template) return;

  const clients = await tx.crmClient.findMany({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    take: 4,
  });
  const branding = await tx.briefTemplate.findFirst({
    where: { tenantId, serviceKey: 'branding', deletedAt: null },
  });
  const website = await tx.briefTemplate.findFirst({
    where: { tenantId, serviceKey: 'website_development', deletedAt: null },
  });

  const demos = [
    {
      title: 'Q3 Social launch brief (demo)',
      template,
      client: clients[0] ?? client,
      status: 'SUBMITTED' as const,
      serviceKey: 'social_media',
      payload: {
        objective: 'Drive awareness for the summer product drop',
        platforms: ['Instagram', 'TikTok'],
        tone: 'Bold, playful, premium',
        postingCadence: '5x / week',
      },
    },
    {
      title: 'Brand refresh intake (demo)',
      template: branding ?? template,
      client: clients[1] ?? client,
      status: 'IN_REVIEW' as const,
      serviceKey: 'branding',
      payload: {
        brandName: (clients[1] ?? client).name,
        positioning: 'Premium creative partner for ambitious local brands',
        audience: 'Founders and marketing leads in the UAE & KSA',
        deliverables: ['Logo', 'Guidelines', 'Social kit'],
        competitors: 'Regional agencies with strong social presence',
      },
    },
    {
      title: 'Homepage redesign brief (demo)',
      template: website ?? template,
      client: clients[2] ?? client,
      status: 'DRAFT' as const,
      serviceKey: 'website_development',
      payload: {
        goals: 'Increase demo requests from the homepage',
        pages: ['Home', 'Services', 'Contact'],
        references: 'Linear, Stripe, Notion',
      },
    },
  ];

  for (const demo of demos) {
    if (!demo.template) continue;
    const existingBrief = await tx.brief.findFirst({
      where: { tenantId, title: demo.title, deletedAt: null },
    });
    if (!existingBrief) {
      await tx.brief.create({
        data: {
          tenantId,
          clientId: demo.client.id,
          templateId: demo.template.id,
          createdById: ownerId,
          title: demo.title,
          serviceKey: demo.serviceKey,
          status: demo.status,
          payload: demo.payload,
        },
      });
    } else {
      await tx.brief.update({
        where: { id: existingBrief.id },
        data: {
          status: demo.status,
          payload: demo.payload,
          templateId: demo.template.id,
          clientId: demo.client.id,
        },
      });
    }
  }
}
