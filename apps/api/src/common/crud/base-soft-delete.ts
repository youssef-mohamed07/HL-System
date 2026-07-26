import type { WhereInput } from './types';

/**
 * Soft-delete where/data helpers (`deletedAt`).
 */
export class BaseSoftDelete {
  static activeWhere(extra: WhereInput = {}): WhereInput {
    return { deletedAt: null, ...extra };
  }

  static deletedWhere(extra: WhereInput = {}): WhereInput {
    return { deletedAt: { not: null }, ...extra };
  }

  static visibilityWhere(deletedOnly?: boolean, extra: WhereInput = {}): WhereInput {
    return deletedOnly ? BaseSoftDelete.deletedWhere(extra) : BaseSoftDelete.activeWhere(extra);
  }

  static markDeleted(updatedById: string, at: Date = new Date()) {
    return { deletedAt: at, updatedById };
  }

  static idsWhere(tenantId: string, ids: string[], extra: WhereInput = {}): WhereInput {
    return {
      tenantId,
      id: { in: ids },
      deletedAt: null,
      ...extra,
    };
  }
}
