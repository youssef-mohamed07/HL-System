import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Seeds versions + pin/draw/timestamp annotations on the approval demo deliverable.
 */
export async function seedTenantAnnotations(
  tx: Tx,
  tenantId: string,
  ownerId?: string,
  workerId?: string,
): Promise<void> {
  if (!ownerId) return;
  const authorId = workerId || ownerId;

  const deliverable = await tx.deliverable.findFirst({
    where: { tenantId, name: 'Approval workflow demo pack', deletedAt: null },
  });
  if (!deliverable) return;

  let v1 = await tx.deliverableVersion.findFirst({
    where: { tenantId, deliverableId: deliverable.id, version: 1 },
  });
  if (!v1) {
    v1 = await tx.deliverableVersion.create({
      data: {
        tenantId,
        deliverableId: deliverable.id,
        version: 1,
        assetUrl:
          deliverable.assetUrl ||
          'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&q=80',
        changeNotes: 'Initial creative draft',
        createdById: authorId,
      },
    });
  }

  let v2 = await tx.deliverableVersion.findFirst({
    where: { tenantId, deliverableId: deliverable.id, version: 2 },
  });
  if (!v2) {
    v2 = await tx.deliverableVersion.create({
      data: {
        tenantId,
        deliverableId: deliverable.id,
        version: 2,
        assetUrl: 'https://images.unsplash.com/photo-1634942537034-2531766767d1?w=1200&q=80',
        changeNotes: 'Revised composition after internal notes',
        createdById: ownerId,
      },
    });
  }

  if (!deliverable.assetUrl) {
    await tx.deliverable.update({
      where: { id: deliverable.id },
      data: { assetUrl: v2.assetUrl },
    });
  }

  const existing = await tx.annotation.count({
    where: { tenantId, deliverableId: deliverable.id, deletedAt: null },
  });
  if (existing > 0) return;

  await tx.annotation.createMany({
    data: [
      {
        tenantId,
        deliverableId: deliverable.id,
        versionId: v1.id,
        authorId: ownerId,
        kind: 'PIN',
        body: 'Logo feels too small against the background',
        x: 0.28,
        y: 0.34,
        color: '#E11D48',
      },
      {
        tenantId,
        deliverableId: deliverable.id,
        versionId: v1.id,
        authorId,
        kind: 'DRAW',
        body: 'Crop tighter on this area',
        pathJson: [
          { x: 0.55, y: 0.4 },
          { x: 0.62, y: 0.42 },
          { x: 0.7, y: 0.5 },
          { x: 0.68, y: 0.62 },
          { x: 0.58, y: 0.6 },
        ],
        color: '#2563EB',
      },
      {
        tenantId,
        deliverableId: deliverable.id,
        versionId: v2.id,
        authorId: ownerId,
        kind: 'TIMESTAMP',
        body: 'Audio sting peaks too loud here',
        timestampSec: 4.2,
        color: '#CA8A04',
      },
      {
        tenantId,
        deliverableId: deliverable.id,
        versionId: v2.id,
        authorId,
        kind: 'PAGE',
        body: 'Footer legal line missing on this page',
        pageNumber: 2,
        x: 0.5,
        y: 0.88,
        color: '#7C3AED',
      },
    ],
  });
}
