import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { ErrorCodes, type CursorPaginatedResult, type PaginatedResult } from '@hl/shared';
import { normalizeListQuery } from '../utils/list';
import { requireTenantId } from '../utils/tenant';
import type { ListQueryDto } from '../dto/list-query.dto';
import { BasePagination } from './base-pagination';
import { BaseValidation } from './base-validation';
import type { BaseCrudRepository } from './base-crud.repository';
import type { ListQueryInput } from './types';

export interface CrudRepoLike<T = unknown> {
  list(
    tenantId: string,
    q: ListQueryInput & Record<string, unknown>,
  ): Promise<{ items: T[]; total: number }>;
  listByCursor?(
    tenantId: string,
    q: ListQueryInput & Record<string, unknown>,
  ): Promise<{ items: T[] }>;
  findById(tenantId: string, id: string, options?: { includeDeleted?: boolean }): Promise<T | null>;
  softDeleteMany(tenantId: string, ids: string[], updatedById: string): Promise<{ count: number }>;
  restoreMany?(tenantId: string, ids: string[], updatedById: string): Promise<{ count: number }>;
  hardDeleteMany?(tenantId: string, ids: string[]): Promise<{ count: number }>;
}

/**
 * Application-layer CRUD base: list/get/bulk delete/restore/hard-delete.
 * Create/update stay in subclasses (entity-specific mapping).
 */
export abstract class BaseCrudService<T, TRepo extends CrudRepoLike<T> = BaseCrudRepository<T>> {
  protected abstract readonly repo: TRepo;
  protected abstract readonly notFoundMessage: string;

  protected tenantId(user: AuthenticatedUser): string {
    return requireTenantId(user);
  }

  protected normalize(query: ListQueryDto): ReturnType<typeof normalizeListQuery> {
    return normalizeListQuery(query);
  }

  /**
   * Extra list filters from the module query DTO (e.g. businessUnitId).
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected listFilters(_query: ListQueryDto): Record<string, unknown> {
    return {};
  }

  async list(user: AuthenticatedUser, query: ListQueryDto): Promise<PaginatedResult<T>> {
    const tenantId = this.tenantId(user);
    const q = this.normalize(query);
    const { items, total } = await this.repo.list(tenantId, {
      ...q,
      ...this.listFilters(query),
    });
    return BasePagination.toOffsetResult(items, total, q.page, q.limit);
  }

  async listCursor(
    user: AuthenticatedUser,
    query: ListQueryDto,
  ): Promise<CursorPaginatedResult<T & { id: string }>> {
    if (!this.repo.listByCursor) {
      throw new Error('Cursor pagination is not supported by this repository');
    }
    const tenantId = this.tenantId(user);
    const q = this.normalize(query);
    const { items } = await this.repo.listByCursor(tenantId, {
      ...q,
      cursor: query.cursor,
      ...this.listFilters(query),
    });
    return BasePagination.toCursorResult(items as Array<T & { id: string }>, q.limit);
  }

  async get(user: AuthenticatedUser, id: string): Promise<T> {
    const tenantId = this.tenantId(user);
    const item = await this.repo.findById(tenantId, id);
    if (!item) {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: this.notFoundMessage,
      });
    }
    return item;
  }

  async bulkDelete(user: AuthenticatedUser, ids: string[]): Promise<{ deleted: number }> {
    const tenantId = this.tenantId(user);
    const result = await this.repo.softDeleteMany(tenantId, ids, user.id);
    return { deleted: result.count };
  }

  async restore(user: AuthenticatedUser, ids: string[]): Promise<{ restored: number }> {
    if (!this.repo.restoreMany) {
      throw new Error('Restore is not supported by this repository');
    }
    const tenantId = this.tenantId(user);
    const result = await this.repo.restoreMany(tenantId, ids, user.id);
    return { restored: result.count };
  }

  async bulkRestore(user: AuthenticatedUser, ids: string[]): Promise<{ restored: number }> {
    return this.restore(user, ids);
  }

  /**
   * Hard delete — Platform Admin only. Does not change existing public APIs
   * unless a controller wires this method.
   */
  async hardDelete(user: AuthenticatedUser, ids: string[]): Promise<{ deleted: number }> {
    if (!user.isPlatformAdmin) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Hard delete requires platform admin',
      });
    }
    if (!this.repo.hardDeleteMany) {
      throw new Error('Hard delete is not supported by this repository');
    }
    const tenantId = this.tenantId(user);
    const result = await this.repo.hardDeleteMany(tenantId, ids);
    return { deleted: result.count };
  }

  protected withUniqueConflict<R>(work: () => Promise<R>, conflictMessage: string): Promise<R> {
    return BaseValidation.withUniqueConflict(work, conflictMessage);
  }
}
