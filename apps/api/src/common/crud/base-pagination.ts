import {
  buildCursorPaginatedResult,
  buildPaginatedResult,
  type CursorPaginatedResult,
  type PaginatedResult,
} from '@hl/shared';

export interface OffsetPaginationArgs {
  skip: number;
  take: number;
}

export interface CursorPaginationArgs {
  take: number;
  cursor?: { id: string };
  skip?: number;
}

/**
 * Offset and cursor pagination helpers.
 */
export class BasePagination {
  static toOffsetArgs(page: number, limit: number): OffsetPaginationArgs {
    const safePage = Math.max(1, page);
    const safeLimit = Math.max(1, Math.min(100, limit));
    return {
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    };
  }

  /**
   * Cursor pagination: fetch `limit + 1` to detect hasMore.
   * Caller should pass items through {@link toCursorResult}.
   */
  static toCursorArgs(limit: number, cursor?: string): CursorPaginationArgs {
    const take = Math.max(1, Math.min(100, limit)) + 1;
    if (!cursor) return { take };
    return {
      take,
      cursor: { id: cursor },
      skip: 1,
    };
  }

  static toOffsetResult<T>(
    items: T[],
    total: number,
    page: number,
    limit: number,
  ): PaginatedResult<T> {
    return buildPaginatedResult(items, total, page, limit);
  }

  static toCursorResult<T extends { id: string }>(
    items: T[],
    limit: number,
  ): CursorPaginatedResult<T> {
    return buildCursorPaginatedResult(items, limit);
  }
}
