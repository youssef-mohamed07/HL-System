import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { buildPaginatedResult, ErrorCodes } from '@hl/shared';
import { UsersRepository } from '../infrastructure/users.repository';

@Injectable()
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}

  async list(user: AuthenticatedUser, page = 1, limit = 20) {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.TENANT_REQUIRED,
        message: 'Tenant context required',
      });
    }
    const { items, total } = await this.repo.listByTenant(user.tenantId, page, limit);
    return buildPaginatedResult(items, total, page, limit);
  }

  async getById(user: AuthenticatedUser, id: string) {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.TENANT_REQUIRED,
        message: 'Tenant context required',
      });
    }
    const found = await this.repo.findById(user.tenantId, id);
    if (!found) {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'User not found',
      });
    }
    return found;
  }
}
