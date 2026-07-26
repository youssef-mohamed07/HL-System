import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository } from '../../../common/crud';
import type { CrudDelegate, CrudTx } from '../../../common/crud';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

const catalogInclude = {
  catalog: { select: { id: true, key: true, name: true } },
};

@Injectable()
export class ServicesRepository extends BaseCrudRepository {
  constructor(
    tenantContext: TenantContextService,
    private readonly prisma: PrismaService,
  ) {
    super(tenantContext);
  }

  protected readonly searchFields = ['name', 'key'];
  protected readonly listInclude = catalogInclude;
  protected readonly detailInclude = catalogInclude;
  protected readonly mutationInclude = catalogInclude;

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.tenantService as unknown as CrudDelegate;
  }

  listCatalog() {
    return this.prisma.db.service.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  create(tenantId: string, data: Prisma.TenantServiceCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.TenantServiceUpdateInput) {
    return super.update(tenantId, id, data);
  }
}
