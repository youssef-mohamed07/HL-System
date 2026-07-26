import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

const PIPELINE: Array<{
  title: string;
  platform: 'INSTAGRAM' | 'FACEBOOK' | 'TIKTOK' | 'LINKEDIN' | 'X' | 'THREADS';
  status: 'IDEA' | 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'SCHEDULED' | 'PUBLISHED';
  daysOffset: number | null;
}> = [
  { title: 'Studio — Summer teaser idea', platform: 'INSTAGRAM', status: 'IDEA', daysOffset: null },
  { title: 'Studio — Carousel draft', platform: 'FACEBOOK', status: 'DRAFT', daysOffset: null },
  { title: 'Studio — Reel in review', platform: 'TIKTOK', status: 'IN_REVIEW', daysOffset: 2 },
  {
    title: 'Studio — LinkedIn thought leadership',
    platform: 'LINKEDIN',
    status: 'APPROVED',
    daysOffset: 3,
  },
  { title: 'Studio — Threads reply pack', platform: 'THREADS', status: 'SCHEDULED', daysOffset: 4 },
  { title: 'Studio — X launch day', platform: 'X', status: 'PUBLISHED', daysOffset: -1 },
];

/**
 * Seeds a Social Media Studio demo pipeline across platforms (idempotent).
 */
export async function seedTenantSocial(tx: Tx, tenantId: string, ownerId?: string): Promise<void> {
  if (!ownerId) return;

  const project = await tx.project.findFirst({
    where: { tenantId, deletedAt: null, status: 'ACTIVE' },
    orderBy: { createdAt: 'asc' },
  });
  if (!project) return;

  for (const demo of PIPELINE) {
    const existing = await tx.socialPost.findFirst({
      where: { tenantId, title: demo.title, deletedAt: null },
    });
    if (existing) continue;

    const scheduledAt =
      demo.daysOffset == null ? null : new Date(Date.now() + demo.daysOffset * 24 * 60 * 60 * 1000);

    await tx.socialPost.create({
      data: {
        tenantId,
        projectId: project.id,
        assigneeId: ownerId,
        platform: demo.platform,
        title: demo.title,
        caption: `${demo.title} — crafted in Social Media Studio`,
        hashtags: '#highlevel #agency #social',
        campaign: 'Q3 Always-on',
        status: demo.status,
        approvalStage:
          demo.status === 'IN_REVIEW'
            ? 'INTERNAL_REVIEW'
            : demo.status === 'APPROVED' || demo.status === 'SCHEDULED'
              ? 'APPROVED'
              : demo.status === 'PUBLISHED'
                ? 'PUBLISHED'
                : 'DRAFT',
        scheduledAt: scheduledAt ?? undefined,
        publishedAt: demo.status === 'PUBLISHED' ? new Date() : undefined,
        createdById: ownerId,
        updatedById: ownerId,
      },
    });
  }
}
