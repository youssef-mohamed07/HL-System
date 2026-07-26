import type { ListQueryDto } from '../dto/list-query.dto';
import { BaseSorting } from '../crud/base-sorting';

export function normalizeListQuery(query: ListQueryDto) {
  return {
    page: query.page ?? 1,
    limit: query.limit ?? 20,
    search: query.search?.trim() || undefined,
    sortBy: query.sortBy ?? 'createdAt',
    sortOrder: query.sortOrder ?? 'desc',
    status: query.status?.trim() || undefined,
  };
}

/** @deprecated Prefer BaseSorting.build — kept for backward compatibility. */
export function buildOrderBy(
  sortBy: string,
  sortOrder: 'asc' | 'desc',
  allowed: string[],
): Record<string, 'asc' | 'desc'> {
  return BaseSorting.build(sortBy, sortOrder, allowed);
}
