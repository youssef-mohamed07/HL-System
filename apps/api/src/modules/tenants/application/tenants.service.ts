import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import type { Prisma } from '@hl/database';
import { ErrorCodes } from '@hl/shared';
import { TenantsRepository } from '../infrastructure/tenants.repository';

@Injectable()
export class TenantsService {
  constructor(private readonly repo: TenantsRepository) {}

  async getCurrent(user: AuthenticatedUser) {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.TENANT_REQUIRED,
        message: 'Tenant context required',
      });
    }
    const tenant = await this.repo.findById(user.tenantId);
    if (!tenant) {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'Tenant not found',
      });
    }
    return tenant;
  }

  async updateBranding(user: AuthenticatedUser, branding: Prisma.InputJsonValue) {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.TENANT_REQUIRED,
        message: 'Tenant context required',
      });
    }
    return this.repo.updateBranding(user.tenantId, branding);
  }
}
