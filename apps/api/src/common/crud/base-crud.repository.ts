import type { TenantContextService } from '../../infrastructure/prisma/tenant-context.service';
import { BaseBulkActions } from './base-bulk-actions';
import { BasePagination } from './base-pagination';
import { BaseQueryBuilder } from './base-query.builder';
import { BaseSorting } from './base-sorting';
import type { CrudDelegate, CrudTx, ListQueryInput, WhereInput } from './types';

/**
 * Tenant-scoped CRUD repository base.
 * Subclasses provide the Prisma delegate and search/sort/include config.
 */
export abstract class BaseCrudRepository<T = unknown> {
  constructor(protected readonly tenantContext: TenantContextService) {}

  protected abstract getDelegate(tx: CrudTx): CrudDelegate;

  /** Scalar or dotted relation paths for text search. */
  protected abstract readonly searchFields: string[];

  protected readonly allowedSortFields: string[] = [
    'createdAt',
    'name',
    'key',
    'status',
    'updatedAt',
  ];

  protected readonly defaultSortBy = 'createdAt';

  /** When false, `status` query param is ignored (e.g. Tag/Label). */
  protected readonly supportsStatusFilter: boolean = true;

  /** Include used for list(). */
  protected readonly listInclude?: Record<string, unknown>;

  /** Include used for findById(). */
  protected readonly detailInclude?: Record<string, unknown>;

  /** Include used for create()/update(). Defaults to detailInclude. */
  protected readonly mutationInclude?: Record<string, unknown>;

  /** Extra where constraints for soft-delete (e.g. `{ isSystem: false }`). */
  protected readonly softDeleteExtraWhere: WhereInput = {};

  protected withTenant<R>(
    tenantId: string,
    work: (tx: CrudTx) => Promise<R>,
    isPlatformAdmin = false,
  ): Promise<R> {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin }, work);
  }

  /**
   * Module-specific filters derived from the list query (FK filters, etc.).
   * Return where fragments that will be ANDed into the list where clause.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected buildExtraFilters(_q: ListQueryInput & Record<string, unknown>): WhereInput[] {
    return [];
  }

  protected buildListWhere(
    tenantId: string,
    q: ListQueryInput & Record<string, unknown>,
  ): WhereInput {
    return BaseQueryBuilder.build({
      tenantId,
      search: q.search,
      searchFields: this.searchFields,
      status: this.supportsStatusFilter ? q.status : undefined,
      deletedOnly: q.deletedOnly,
      filters: this.buildExtraFilters(q),
    });
  }

  protected buildOrderBy(q: ListQueryInput) {
    return BaseSorting.buildMany(
      { sortBy: q.sortBy, sortOrder: q.sortOrder },
      this.allowedSortFields,
      this.defaultSortBy,
    );
  }

  list(tenantId: string, q: ListQueryInput & Record<string, unknown>) {
    return this.withTenant(tenantId, async (tx) => {
      const where = this.buildListWhere(tenantId, q);
      const { skip, take } = BasePagination.toOffsetArgs(q.page, q.limit);
      const delegate = this.getDelegate(tx);
      const findArgs: Record<string, unknown> = {
        where,
        skip,
        take,
        orderBy: this.buildOrderBy(q),
      };
      if (this.listInclude) findArgs.include = this.listInclude;

      const [items, total] = await Promise.all([
        delegate.findMany(findArgs) as Promise<T[]>,
        delegate.count({ where }),
      ]);
      return { items, total };
    });
  }

  /**
   * Cursor-based list. Returns `limit + 1` items for hasMore detection;
   * use BasePagination.toCursorResult in the service layer.
   */
  listByCursor(tenantId: string, q: ListQueryInput & Record<string, unknown>) {
    return this.withTenant(tenantId, async (tx) => {
      const where = this.buildListWhere(tenantId, q);
      const cursorArgs = BasePagination.toCursorArgs(q.limit, q.cursor);
      const delegate = this.getDelegate(tx);
      const findArgs: Record<string, unknown> = {
        where,
        take: cursorArgs.take,
        orderBy: this.buildOrderBy(q),
      };
      if (cursorArgs.cursor) {
        findArgs.cursor = cursorArgs.cursor;
        findArgs.skip = cursorArgs.skip;
      }
      if (this.listInclude) findArgs.include = this.listInclude;
      const items = (await delegate.findMany(findArgs)) as T[];
      return { items };
    });
  }

  findById(tenantId: string, id: string, options?: { includeDeleted?: boolean }) {
    return this.withTenant(tenantId, (tx) => {
      const where: WhereInput = {
        id,
        tenantId,
        ...(options?.includeDeleted ? {} : { deletedAt: null }),
      };
      const args: Record<string, unknown> = { where };
      if (this.detailInclude) args.include = this.detailInclude;
      return this.getDelegate(tx).findFirst(args) as Promise<T | null>;
    });
  }

  create(tenantId: string, data: unknown) {
    return this.withTenant(tenantId, (tx) => {
      const args: Record<string, unknown> = { data };
      const include = this.mutationInclude ?? this.detailInclude;
      if (include) args.include = include;
      return this.getDelegate(tx).create(args) as Promise<T>;
    });
  }

  update(tenantId: string, id: string, data: unknown) {
    return this.withTenant(tenantId, (tx) => {
      const args: Record<string, unknown> = { where: { id }, data };
      const include = this.mutationInclude ?? this.detailInclude;
      if (include) args.include = include;
      return this.getDelegate(tx).update(args) as Promise<T>;
    });
  }

  softDeleteMany(tenantId: string, ids: string[], updatedById: string) {
    return this.withTenant(tenantId, (tx) =>
      BaseBulkActions.softDeleteMany(
        this.getDelegate(tx),
        tenantId,
        ids,
        updatedById,
        this.softDeleteExtraWhere,
      ),
    );
  }

  restoreMany(tenantId: string, ids: string[], updatedById: string) {
    return this.withTenant(tenantId, (tx) =>
      BaseBulkActions.restoreMany(
        this.getDelegate(tx),
        tenantId,
        ids,
        updatedById,
        this.softDeleteExtraWhere,
      ),
    );
  }

  /** Permanent delete — call only from platform-admin gated service methods. */
  hardDeleteMany(tenantId: string, ids: string[]) {
    return this.withTenant(
      tenantId,
      (tx) =>
        BaseBulkActions.hardDeleteMany(
          this.getDelegate(tx),
          tenantId,
          ids,
          this.softDeleteExtraWhere,
        ),
      true,
    );
  }
}
