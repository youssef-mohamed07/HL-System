import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Seeds demo client files into standard folders (idempotent).
 */
export async function seedTenantFiles(tx: Tx, tenantId: string, ownerId?: string): Promise<void> {
  if (!ownerId) return;

  const client = await tx.crmClient.findFirst({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  if (!client) return;

  const folders = await tx.crmClientFolder.findMany({
    where: { tenantId, clientId: client.id, deletedAt: null },
  });
  if (!folders.length) return;

  const byKey = new Map(folders.map((f) => [f.key, f]));

  const demos: Array<{
    key: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  }> = [
    {
      key: 'BRAND_ASSETS',
      fileName: 'logo-primary.svg',
      mimeType: 'image/svg+xml',
      sizeBytes: 4200,
    },
    {
      key: 'BRAND_ASSETS',
      fileName: 'logo-wordmark.svg',
      mimeType: 'image/svg+xml',
      sizeBytes: 6100,
    },
    {
      key: 'BRAND_ASSETS',
      fileName: 'brand-guidelines.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 240000,
    },
    {
      key: 'IDENTITY',
      fileName: 'color-palette.png',
      mimeType: 'image/png',
      sizeBytes: 88000,
    },
    {
      key: 'BRIEFS',
      fileName: 'q3-campaign-brief.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 56000,
    },
    {
      key: 'CONTRACTS',
      fileName: 'msa-signed.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 120000,
    },
    {
      key: 'PRINT',
      fileName: 'business-card-print.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 96000,
    },
    {
      key: 'PACKAGING',
      fileName: 'sleeve-dieline.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 142000,
    },
    {
      key: 'INVOICES',
      fileName: 'invoice-june-2026.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 38000,
    },
  ];

  for (const demo of demos) {
    const folder = byKey.get(demo.key as never);
    if (!folder) continue;
    const existing = await tx.crmClientFile.findFirst({
      where: {
        tenantId,
        clientId: client.id,
        fileName: demo.fileName,
        deletedAt: null,
      },
    });
    if (existing) continue;

    await tx.crmClientFile.create({
      data: {
        tenantId,
        clientId: client.id,
        folderId: folder.id,
        fileName: demo.fileName,
        mimeType: demo.mimeType,
        sizeBytes: BigInt(demo.sizeBytes),
        objectKey: `${tenantId}/seed/${client.id}/${demo.fileName}`,
        version: 1,
        createdById: ownerId,
        updatedById: ownerId,
      },
    });
  }

  // Versioned asset example
  const parentName = 'logo-primary.svg';
  const parent = await tx.crmClientFile.findFirst({
    where: { tenantId, clientId: client.id, fileName: parentName, deletedAt: null },
  });
  if (parent) {
    const v2Name = 'logo-primary-v2.svg';
    const v2 = await tx.crmClientFile.findFirst({
      where: { tenantId, clientId: client.id, fileName: v2Name, deletedAt: null },
    });
    if (!v2) {
      await tx.crmClientFile.create({
        data: {
          tenantId,
          clientId: client.id,
          folderId: parent.folderId,
          fileName: v2Name,
          mimeType: 'image/svg+xml',
          sizeBytes: BigInt(4800),
          objectKey: `${tenantId}/seed/${client.id}/${v2Name}`,
          version: 2,
          parentFileId: parent.id,
          createdById: ownerId,
          updatedById: ownerId,
        },
      });
    }
  }
}
