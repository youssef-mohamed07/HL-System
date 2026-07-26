import type { WhereInput } from './types';

/**
 * Restore helpers for soft-deleted rows.
 */
export class BaseRestore {
  static idsWhere(tenantId: string, ids: string[], extra: WhereInput = {}): WhereInput {
    return {
      tenantId,
      id: { in: ids },
      deletedAt: { not: null },
      ...extra,
    };
  }

  static markRestored(updatedById: string) {
    return { deletedAt: null, updatedById };
  }
}
