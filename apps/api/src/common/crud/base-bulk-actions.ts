import { BaseRestore } from './base-restore';
import { BaseSoftDelete } from './base-soft-delete';
import type { CrudDelegate, WhereInput } from './types';

/**
 * Bulk soft-delete / restore / hard-delete operations on a Prisma delegate.
 */
export class BaseBulkActions {
  static softDeleteMany(
    delegate: CrudDelegate,
    tenantId: string,
    ids: string[],
    updatedById: string,
    extraWhere: WhereInput = {},
  ) {
    return delegate.updateMany({
      where: BaseSoftDelete.idsWhere(tenantId, ids, extraWhere),
      data: BaseSoftDelete.markDeleted(updatedById),
    });
  }

  static restoreMany(
    delegate: CrudDelegate,
    tenantId: string,
    ids: string[],
    updatedById: string,
    extraWhere: WhereInput = {},
  ) {
    return delegate.updateMany({
      where: BaseRestore.idsWhere(tenantId, ids, extraWhere),
      data: BaseRestore.markRestored(updatedById),
    });
  }

  /** Permanent delete — intended for platform-admin flows only. */
  static hardDeleteMany(
    delegate: CrudDelegate,
    tenantId: string,
    ids: string[],
    extraWhere: WhereInput = {},
  ) {
    return delegate.deleteMany({
      where: {
        tenantId,
        id: { in: ids },
        ...extraWhere,
      },
    });
  }
}
