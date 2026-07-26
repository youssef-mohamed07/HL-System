import type { Prisma } from '@prisma/client';
import {
  DEFAULT_BUSINESS_UNITS,
  DEFAULT_DEPARTMENTS,
  DEFAULT_POSITIONS,
  DEFAULT_TEAMS,
  SERVICE_CATALOG,
} from '@hl/shared';

type Tx = Prisma.TransactionClient;

/**
 * Seeds core business structure for a tenant (idempotent).
 */
export async function seedTenantBusinessDomain(tx: Tx, tenantId: string): Promise<void> {
  const catalog = await tx.service.findMany();
  const catalogByKey = new Map(catalog.map((s) => [s.key, s]));

  for (const service of SERVICE_CATALOG) {
    const catalogRow = catalogByKey.get(service.key);
    const existing = await tx.tenantService.findFirst({
      where: { tenantId, key: service.key },
    });
    if (!existing) {
      await tx.tenantService.create({
        data: {
          tenantId,
          key: service.key,
          name: service.name,
          description: service.description,
          catalogId: catalogRow?.id,
          status: 'ACTIVE',
        },
      });
    }
  }

  const buIds = new Map<string, string>();
  for (const bu of DEFAULT_BUSINESS_UNITS) {
    let row = await tx.businessUnit.findFirst({
      where: { tenantId, key: bu.key },
    });
    if (!row) {
      row = await tx.businessUnit.create({
        data: {
          tenantId,
          key: bu.key,
          name: bu.name,
          status: 'ACTIVE',
        },
      });
    }
    buIds.set(bu.key, row.id);
  }

  for (const dept of DEFAULT_DEPARTMENTS) {
    const existing = await tx.department.findFirst({
      where: { tenantId, key: dept.key },
    });
    if (!existing) {
      await tx.department.create({
        data: {
          tenantId,
          key: dept.key,
          name: dept.name,
          businessUnitId: buIds.get(dept.businessUnitKey),
          status: 'ACTIVE',
        },
      });
    }
  }

  for (const position of DEFAULT_POSITIONS) {
    const existing = await tx.position.findFirst({
      where: { tenantId, key: position.key },
    });
    if (!existing) {
      await tx.position.create({
        data: {
          tenantId,
          key: position.key,
          name: position.name,
          isSystem: true,
          status: 'ACTIVE',
        },
      });
    }
  }

  for (const team of DEFAULT_TEAMS) {
    const buId = buIds.get(team.businessUnitKey);
    if (!buId) continue;
    const existing = await tx.team.findFirst({
      where: { tenantId, key: team.key },
    });
    if (!existing) {
      await tx.team.create({
        data: {
          tenantId,
          key: team.key,
          name: team.name,
          businessUnitId: buId,
          status: 'ACTIVE',
        },
      });
    }
  }
}
