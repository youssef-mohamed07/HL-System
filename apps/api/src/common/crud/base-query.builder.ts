import { BaseFilter } from './base-filter';
import { BaseSearch } from './base-search';
import { BaseSoftDelete } from './base-soft-delete';
import type { WhereInput } from './types';

export interface QueryBuilderInput {
  tenantId: string;
  search?: string;
  searchFields?: string[];
  status?: string;
  deletedOnly?: boolean;
  /** Additional where fragments (ANDed). */
  filters?: Array<WhereInput | undefined | null | false>;
}

/**
 * Composes tenant + soft-delete + status + search + generic filters.
 */
export class BaseQueryBuilder {
  static build(input: QueryBuilderInput): WhereInput {
    const searchClause = BaseSearch.or(input.searchFields ?? [], input.search);
    return BaseFilter.merge(
      { tenantId: input.tenantId },
      BaseSoftDelete.visibilityWhere(input.deletedOnly),
      BaseFilter.status(input.status),
      searchClause,
      ...(input.filters ?? []),
    );
  }
}
