import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { RoleScope } from '@hl/auth';
import { buildPaginatedResult, ErrorCodes, slugSchema } from '@hl/shared';
import type { SubscriptionStatus, TenantStatus } from '@hl/database';
import { PlatformRepository } from '../infrastructure/platform.repository';

@Injectable()
export class PlatformService {
  constructor(private readonly repo: PlatformRepository) {}

  private assertPlatform(user: AuthenticatedUser) {
    if (user.roleScope !== RoleScope.PLATFORM || !user.isPlatformAdmin) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Platform admin required',
      });
    }
  }

  async listTenants(user: AuthenticatedUser, page = 1, limit = 20, search?: string) {
    this.assertPlatform(user);
    const { items, total } = await this.repo.listTenants(page, limit, search);
    return buildPaginatedResult(items, total, page, limit);
  }

  async getTenant(user: AuthenticatedUser, id: string) {
    this.assertPlatform(user);
    const tenant = await this.repo.findTenant(id);
    if (!tenant) {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'Tenant not found',
      });
    }
    return tenant;
  }

  async createTenant(
    user: AuthenticatedUser,
    input: { slug: string; name: string; planCode?: string },
  ) {
    this.assertPlatform(user);
    const slug = slugSchema.parse(input.slug);
    try {
      return await this.repo.createTenant(
        {
          slug,
          name: input.name,
          planCode: input.planCode,
        },
        user.id,
      );
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code: string }).code === 'P2002'
      ) {
        throw new ConflictException({
          code: ErrorCodes.CONFLICT,
          message: 'Tenant slug already exists',
        });
      }
      throw error;
    }
  }

  async setTenantStatus(user: AuthenticatedUser, id: string, status: TenantStatus) {
    this.assertPlatform(user);
    await this.getTenant(user, id);
    return this.repo.updateTenantStatus(id, status, user.id);
  }

  async updateTenant(
    user: AuthenticatedUser,
    id: string,
    input: { name?: string; status?: TenantStatus; planCode?: string },
  ) {
    this.assertPlatform(user);
    await this.getTenant(user, id);
    const result = await this.repo.updateTenant(id, input, user.id);
    if ('error' in result && result.error === 'PLAN_NOT_FOUND') {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'Plan not found',
      });
    }
    return result.tenant;
  }

  async listPlans(user: AuthenticatedUser) {
    this.assertPlatform(user);
    return this.repo.listPlans();
  }

  async createPlan(
    user: AuthenticatedUser,
    input: {
      code: string;
      name: string;
      description?: string;
      maxUsers?: number;
      maxStorageGb?: number;
      isActive?: boolean;
    },
  ) {
    this.assertPlatform(user);
    try {
      return await this.repo.createPlan(input, user.id);
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code: string }).code === 'P2002'
      ) {
        throw new ConflictException({
          code: ErrorCodes.CONFLICT,
          message: 'Plan code already exists',
        });
      }
      throw error;
    }
  }

  async updatePlan(
    user: AuthenticatedUser,
    id: string,
    input: {
      name?: string;
      description?: string;
      maxUsers?: number;
      maxStorageGb?: number;
      isActive?: boolean;
    },
  ) {
    this.assertPlatform(user);
    try {
      return await this.repo.updatePlan(id, input, user.id);
    } catch {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'Plan not found',
      });
    }
  }

  async listSubscriptions(user: AuthenticatedUser, page = 1, limit = 50) {
    this.assertPlatform(user);
    const { items, total } = await this.repo.listSubscriptions(page, limit);
    return buildPaginatedResult(items, total, page, limit);
  }

  async updateSubscription(
    user: AuthenticatedUser,
    id: string,
    input: {
      status?: SubscriptionStatus;
      planCode?: string;
      extendDays?: number;
    },
  ) {
    this.assertPlatform(user);
    const result = await this.repo.updateSubscription(id, input, user.id);
    if (!result) {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'Subscription not found',
      });
    }
    if ('error' in result && result.error === 'PLAN_NOT_FOUND') {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'Plan not found',
      });
    }
    return result.subscription;
  }

  async listPlatformUsers(user: AuthenticatedUser) {
    this.assertPlatform(user);
    return this.repo.listPlatformUsers();
  }

  async setPlatformUserActive(user: AuthenticatedUser, id: string, isActive: boolean) {
    this.assertPlatform(user);
    if (id === user.id && !isActive) {
      throw new ConflictException({
        code: ErrorCodes.CONFLICT,
        message: 'You cannot deactivate your own operator account',
      });
    }
    try {
      return await this.repo.setPlatformUserActive(id, isActive, user.id);
    } catch {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'Platform user not found',
      });
    }
  }

  async listTenantUsers(user: AuthenticatedUser, page = 1, limit = 50, tenantId?: string) {
    this.assertPlatform(user);
    const { items, total } = await this.repo.listTenantUsers(page, limit, tenantId);
    return buildPaginatedResult(items, total, page, limit);
  }

  async setTenantUserActive(user: AuthenticatedUser, id: string, isActive: boolean) {
    this.assertPlatform(user);
    try {
      return await this.repo.setTenantUserActive(id, isActive, user.id);
    } catch {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'User not found',
      });
    }
  }

  async listAudit(
    user: AuthenticatedUser,
    page = 1,
    limit = 50,
    filters?: { tenantId?: string; action?: string },
  ) {
    this.assertPlatform(user);
    const { items, total } = await this.repo.listAudit(page, limit, filters);
    return buildPaginatedResult(items, total, page, limit);
  }

  async getOverview(user: AuthenticatedUser) {
    this.assertPlatform(user);
    return this.repo.getOverview();
  }
}
