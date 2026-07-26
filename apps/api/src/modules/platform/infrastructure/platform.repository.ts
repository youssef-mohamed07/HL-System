import { Injectable } from '@nestjs/common';
import { RoleScope } from '@hl/auth';
import { seedTenantBusinessDomain, type SubscriptionStatus, type TenantStatus } from '@hl/database';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

type Tx = Parameters<Parameters<TenantContextService['runWithContext']>[1]>[0];

@Injectable()
export class PlatformRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  private audit(
    tx: Tx,
    input: {
      actorPlatformId: string;
      action: string;
      resource?: string;
      resourceId?: string;
      tenantId?: string | null;
      metadata?: Prisma.InputJsonValue;
    },
  ) {
    return tx.auditLog.create({
      data: {
        tenantId: input.tenantId ?? null,
        actorType: 'PLATFORM_USER',
        actorPlatformId: input.actorPlatformId,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId,
        metadata: input.metadata ?? {},
      },
    });
  }

  listTenants(page: number, limit: number, search?: string) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const where = search?.trim()
          ? {
              OR: [
                { name: { contains: search.trim(), mode: 'insensitive' as const } },
                { slug: { contains: search.trim(), mode: 'insensitive' as const } },
              ],
            }
          : {};
        const [items, total] = await Promise.all([
          tx.tenant.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
              plan: true,
              subscriptions: { take: 1, orderBy: { createdAt: 'desc' } },
              _count: {
                select: {
                  users: true,
                  projects: true,
                  crmClients: true,
                },
              },
            },
          }),
          tx.tenant.count({ where }),
        ]);
        return { items, total };
      },
    );
  }

  findTenant(id: string) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const tenant = await tx.tenant.findUnique({
          where: { id },
          include: {
            plan: true,
            subscriptions: {
              orderBy: { createdAt: 'desc' },
              include: { plan: true },
            },
            _count: {
              select: {
                users: true,
                projects: true,
                crmClients: true,
                files: true,
                supportTickets: true,
              },
            },
          },
        });
        if (!tenant) return null;

        const users = await tx.user.findMany({
          where: { tenantId: id },
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
            userRoles: {
              take: 3,
              include: { role: { select: { key: true, name: true } } },
            },
          },
        });

        return { ...tenant, users };
      },
    );
  }

  async createTenant(
    input: {
      slug: string;
      name: string;
      planCode?: string;
      status?: TenantStatus;
    },
    actorPlatformId: string,
  ) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const plan = await tx.plan.findUnique({
          where: { code: input.planCode ?? 'starter' },
        });

        const tenant = await tx.tenant.create({
          data: {
            slug: input.slug,
            name: input.name,
            status: input.status ?? 'TRIAL',
            planId: plan?.id,
            branding: {},
          },
        });

        if (plan) {
          const now = new Date();
          const end = new Date(now);
          end.setDate(end.getDate() + 30);
          await tx.subscription.create({
            data: {
              tenantId: tenant.id,
              planId: plan.id,
              status: 'TRIALING',
              currentPeriodStart: now,
              currentPeriodEnd: end,
            },
          });
        }

        const templates = await tx.role.findMany({
          where: { tenantId: null, scope: RoleScope.TENANT, isSystem: true },
          include: { rolePermissions: true },
        });

        for (const template of templates) {
          const created = await tx.role.create({
            data: {
              tenantId: tenant.id,
              key: template.key,
              name: template.name,
              description: template.description,
              scope: RoleScope.TENANT,
              audience: template.audience,
              isSystem: true,
            },
          });
          if (template.rolePermissions.length > 0) {
            await tx.rolePermission.createMany({
              data: template.rolePermissions.map((rp) => ({
                roleId: created.id,
                permissionId: rp.permissionId,
              })),
            });
          }
        }

        await seedTenantBusinessDomain(tx, tenant.id);
        await this.audit(tx, {
          actorPlatformId,
          action: 'platform.tenant.create',
          resource: 'tenant',
          resourceId: tenant.id,
          tenantId: tenant.id,
          metadata: { slug: tenant.slug, name: tenant.name, planCode: plan?.code },
        });

        return tenant;
      },
    );
  }

  updateTenantStatus(id: string, status: TenantStatus, actorPlatformId: string) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const tenant = await tx.tenant.update({
          where: { id },
          data: { status },
        });
        await this.audit(tx, {
          actorPlatformId,
          action: 'platform.tenant.status',
          resource: 'tenant',
          resourceId: id,
          tenantId: id,
          metadata: { status },
        });
        return tenant;
      },
    );
  }

  async updateTenant(
    id: string,
    input: { name?: string; status?: TenantStatus; planCode?: string },
    actorPlatformId: string,
  ) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        let planId: string | undefined;
        if (input.planCode) {
          const plan = await tx.plan.findUnique({ where: { code: input.planCode } });
          if (!plan) return { error: 'PLAN_NOT_FOUND' as const };
          planId = plan.id;

          const latest = await tx.subscription.findFirst({
            where: { tenantId: id },
            orderBy: { createdAt: 'desc' },
          });
          if (latest) {
            await tx.subscription.update({
              where: { id: latest.id },
              data: { planId: plan.id },
            });
          } else {
            const now = new Date();
            const end = new Date(now);
            end.setDate(end.getDate() + 30);
            await tx.subscription.create({
              data: {
                tenantId: id,
                planId: plan.id,
                status: 'TRIALING',
                currentPeriodStart: now,
                currentPeriodEnd: end,
              },
            });
          }
        }

        const tenant = await tx.tenant.update({
          where: { id },
          data: {
            ...(input.name ? { name: input.name } : {}),
            ...(input.status ? { status: input.status } : {}),
            ...(planId ? { planId } : {}),
          },
          include: {
            plan: true,
            subscriptions: { orderBy: { createdAt: 'desc' }, include: { plan: true } },
          },
        });

        await this.audit(tx, {
          actorPlatformId,
          action: 'platform.tenant.update',
          resource: 'tenant',
          resourceId: id,
          tenantId: id,
          metadata: input,
        });

        return { tenant };
      },
    );
  }

  listPlans() {
    return this.prisma.db.plan.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { tenants: true, subscriptions: true } } },
    });
  }

  createPlan(
    input: {
      code: string;
      name: string;
      description?: string;
      maxUsers?: number;
      maxStorageGb?: number;
      isActive?: boolean;
    },
    actorPlatformId: string,
  ) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const plan = await tx.plan.create({
          data: {
            code: input.code,
            name: input.name,
            description: input.description,
            maxUsers: input.maxUsers ?? 25,
            maxStorageGb: input.maxStorageGb ?? 50,
            isActive: input.isActive ?? true,
          },
        });
        await this.audit(tx, {
          actorPlatformId,
          action: 'platform.plan.create',
          resource: 'plan',
          resourceId: plan.id,
          metadata: { code: plan.code },
        });
        return plan;
      },
    );
  }

  updatePlan(
    id: string,
    input: {
      name?: string;
      description?: string;
      maxUsers?: number;
      maxStorageGb?: number;
      isActive?: boolean;
    },
    actorPlatformId: string,
  ) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const plan = await tx.plan.update({
          where: { id },
          data: input,
          include: { _count: { select: { tenants: true, subscriptions: true } } },
        });
        await this.audit(tx, {
          actorPlatformId,
          action: 'platform.plan.update',
          resource: 'plan',
          resourceId: id,
          metadata: input,
        });
        return plan;
      },
    );
  }

  listSubscriptions(page: number, limit: number) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.subscription.findMany({
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
              tenant: { select: { id: true, name: true, slug: true, status: true } },
              plan: true,
            },
          }),
          tx.subscription.count(),
        ]);
        return { items, total };
      },
    );
  }

  async updateSubscription(
    id: string,
    input: {
      status?: SubscriptionStatus;
      planCode?: string;
      extendDays?: number;
    },
    actorPlatformId: string,
  ) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const existing = await tx.subscription.findUnique({ where: { id } });
        if (!existing) return null;

        let planId: string | undefined;
        if (input.planCode) {
          const plan = await tx.plan.findUnique({ where: { code: input.planCode } });
          if (!plan) return { error: 'PLAN_NOT_FOUND' as const };
          planId = plan.id;
          await tx.tenant.update({
            where: { id: existing.tenantId },
            data: { planId: plan.id },
          });
        }

        let currentPeriodEnd: Date | undefined;
        if (input.extendDays) {
          const base =
            existing.currentPeriodEnd > new Date() ? existing.currentPeriodEnd : new Date();
          currentPeriodEnd = new Date(base);
          currentPeriodEnd.setDate(currentPeriodEnd.getDate() + input.extendDays);
        }

        const subscription = await tx.subscription.update({
          where: { id },
          data: {
            ...(input.status ? { status: input.status } : {}),
            ...(planId ? { planId } : {}),
            ...(currentPeriodEnd ? { currentPeriodEnd } : {}),
          },
          include: {
            tenant: { select: { id: true, name: true, slug: true, status: true } },
            plan: true,
          },
        });

        await this.audit(tx, {
          actorPlatformId,
          action: 'platform.subscription.update',
          resource: 'subscription',
          resourceId: id,
          tenantId: existing.tenantId,
          metadata: input,
        });

        return { subscription };
      },
    );
  }

  listPlatformUsers() {
    return this.prisma.db.platformUser.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  setPlatformUserActive(id: string, isActive: boolean, actorPlatformId: string) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const user = await tx.platformUser.update({
          where: { id },
          data: { isActive },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
          },
        });
        await this.audit(tx, {
          actorPlatformId,
          action: 'platform.operator.status',
          resource: 'platform_user',
          resourceId: id,
          metadata: { isActive },
        });
        return user;
      },
    );
  }

  listTenantUsers(page: number, limit: number, tenantId?: string) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const where = tenantId ? { tenantId } : {};
        const [items, total] = await Promise.all([
          tx.user.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              isActive: true,
              lastLoginAt: true,
              createdAt: true,
              tenant: { select: { id: true, name: true, slug: true } },
              userRoles: {
                take: 3,
                include: { role: { select: { key: true, name: true } } },
              },
            },
          }),
          tx.user.count({ where }),
        ]);
        return { items, total };
      },
    );
  }

  setTenantUserActive(id: string, isActive: boolean, actorPlatformId: string) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const user = await tx.user.update({
          where: { id },
          data: { isActive },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
            tenantId: true,
            tenant: { select: { id: true, name: true, slug: true } },
          },
        });
        await this.audit(tx, {
          actorPlatformId,
          action: 'platform.user.status',
          resource: 'user',
          resourceId: id,
          tenantId: user.tenantId,
          metadata: { isActive },
        });
        return user;
      },
    );
  }

  listAudit(page: number, limit: number, filters?: { tenantId?: string; action?: string }) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const where = {
          ...(filters?.tenantId ? { tenantId: filters.tenantId } : {}),
          ...(filters?.action
            ? { action: { contains: filters.action, mode: 'insensitive' as const } }
            : {}),
        };
        const [items, total] = await Promise.all([
          tx.auditLog.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
              tenant: { select: { id: true, name: true, slug: true } },
              actorPlatform: {
                select: { id: true, email: true, firstName: true, lastName: true },
              },
              actorUser: {
                select: { id: true, email: true, firstName: true, lastName: true },
              },
            },
          }),
          tx.auditLog.count({ where }),
        ]);
        return { items, total };
      },
    );
  }

  getOverview() {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        const [
          tenantTotal,
          tenantsByStatus,
          subscriptionTotal,
          subscriptionsByStatus,
          activePlans,
          platformUsers,
          tenantUsers,
          activeTenantUsers,
          recentTenants,
          plans,
          recentAudit,
        ] = await Promise.all([
          tx.tenant.count(),
          tx.tenant.groupBy({ by: ['status'], _count: { _all: true } }),
          tx.subscription.count(),
          tx.subscription.groupBy({ by: ['status'], _count: { _all: true } }),
          tx.plan.count({ where: { isActive: true } }),
          tx.platformUser.count({ where: { isActive: true } }),
          tx.user.count(),
          tx.user.count({ where: { isActive: true } }),
          tx.tenant.findMany({
            take: 8,
            orderBy: { createdAt: 'desc' },
            include: {
              plan: true,
              subscriptions: { take: 1, orderBy: { createdAt: 'desc' } },
              _count: { select: { users: true } },
            },
          }),
          tx.plan.findMany({
            orderBy: { name: 'asc' },
            include: { _count: { select: { tenants: true, subscriptions: true } } },
          }),
          tx.auditLog.findMany({
            take: 8,
            orderBy: { createdAt: 'desc' },
            include: {
              tenant: { select: { id: true, name: true, slug: true } },
              actorPlatform: { select: { email: true, firstName: true, lastName: true } },
            },
          }),
        ]);

        const statusMap = (rows: Array<{ status: string; _count: { _all: number } }>) =>
          Object.fromEntries(rows.map((r) => [r.status, r._count._all]));

        return {
          tenants: {
            total: tenantTotal,
            byStatus: statusMap(tenantsByStatus),
          },
          subscriptions: {
            total: subscriptionTotal,
            byStatus: statusMap(subscriptionsByStatus),
          },
          plans: {
            active: activePlans,
            items: plans,
          },
          users: {
            platform: platformUsers,
            tenant: tenantUsers,
            tenantActive: activeTenantUsers,
          },
          recentTenants,
          recentAudit,
        };
      },
    );
  }
}
