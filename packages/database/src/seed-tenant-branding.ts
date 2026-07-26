import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

const DEFAULT_CHECKLIST = [
  { id: 'logo-primary', label: 'Primary logo locked', category: 'assets', done: true },
  {
    id: 'logo-clearspace',
    label: 'Clear space rules documented',
    category: 'guidelines',
    done: true,
  },
  { id: 'color-palette', label: 'Core color palette defined', category: 'colors', done: true },
  { id: 'type-pair', label: 'Type pairing approved', category: 'typography', done: false },
  { id: 'packaging-spec', label: 'Packaging dieline reviewed', category: 'packaging', done: false },
  { id: 'print-proof', label: 'Print proof checklist complete', category: 'print', done: false },
  { id: 'client-signoff', label: 'Client brand kit sign-off', category: 'approval', done: false },
];

/**
 * Seeds a demo brand kit + packaging/print placeholder files (idempotent).
 */
export async function seedTenantBranding(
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

  const kitName = 'Primary brand kit';
  const existing = await tx.clientBrandKit.findFirst({
    where: { tenantId, clientId: client.id, name: kitName, deletedAt: null },
  });
  if (!existing) {
    await tx.clientBrandKit.create({
      data: {
        tenantId,
        clientId: client.id,
        name: kitName,
        status: 'IN_REVIEW',
        colors: [
          { name: 'Teal', hex: '#0F766E', usage: 'Primary' },
          { name: 'Ink', hex: '#0F172A', usage: 'Text' },
          { name: 'Sand', hex: '#F5F0E8', usage: 'Background' },
          { name: 'Accent', hex: '#C2410C', usage: 'CTA' },
        ],
        typography: [
          { family: 'Sora', role: 'Display', weights: '600,700', notes: 'Headlines' },
          { family: 'Source Sans 3', role: 'Body', weights: '400,600', notes: 'UI + body' },
        ],
        guidelines: {
          voice: 'Confident, clear, human — never corporate fluff.',
          do: ['Use teal on white or sand', 'Keep logo clear space = x-height'],
          dont: ['Stretch logos', 'Use low-contrast teal on sand'],
          usageNotes: 'Preferred lockup is wordmark + icon left.',
        },
        checklist: DEFAULT_CHECKLIST,
        notes: 'Seeded Northwind brand kit for Branding Studio demos.',
        createdById: ownerId,
        updatedById: ownerId,
      },
    });
  }

  for (const folder of [
    { key: 'PACKAGING' as const, name: 'Packaging' },
    { key: 'PRINT' as const, name: 'Print Files' },
  ]) {
    await tx.crmClientFolder.upsert({
      where: {
        tenantId_clientId_key: { tenantId, clientId: client.id, key: folder.key },
      },
      create: {
        tenantId,
        clientId: client.id,
        key: folder.key,
        name: folder.name,
        createdById: ownerId,
        updatedById: ownerId,
      },
      update: {},
    });
  }

  const folders = await tx.crmClientFolder.findMany({
    where: { tenantId, clientId: client.id, deletedAt: null },
  });
  const byKey = new Map(folders.map((f) => [f.key, f]));

  const demos = [
    {
      key: 'PACKAGING',
      fileName: 'box-dieline.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 180000,
    },
    {
      key: 'PRINT',
      fileName: 'business-card-print.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 96000,
    },
  ] as const;

  for (const demo of demos) {
    const folder = byKey.get(demo.key);
    if (!folder) continue;
    const exists = await tx.crmClientFile.findFirst({
      where: { tenantId, clientId: client.id, fileName: demo.fileName, deletedAt: null },
    });
    if (exists) continue;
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
}
