import { Injectable } from '@nestjs/common';
import { Prisma } from '@hl/database';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { SYSTEM_ROLE_PERMISSIONS, SystemRoles } from '@hl/auth';

@Injectable()
export class AuthRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  findTenantBySlug(slug: string) {
    return this.prisma.db.tenant.findUnique({ where: { slug } });
  }

  findTenantById(id: string) {
    return this.prisma.db.tenant.findUnique({ where: { id } });
  }

  findPlatformUserByEmail(email: string) {
    return this.prisma.db.platformUser.findUnique({ where: { email } });
  }

  findPlatformUserById(id: string) {
    return this.prisma.db.platformUser.findUnique({ where: { id } });
  }

  findSessionById(id: string) {
    return this.tenantContext.runWithContext({ tenantId: null, isPlatformAdmin: true }, (tx) =>
      tx.session.findUnique({ where: { id } }),
    );
  }

  /** Resolve company user by email (single-company login — no slug required). */
  findActiveTenantUserByEmail(email: string) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        return tx.user.findFirst({
          where: {
            email: email.toLowerCase(),
            isActive: true,
            memberships: { some: { status: 'ACTIVE' } },
            tenant: { status: 'ACTIVE' },
          },
          include: {
            tenant: true,
            credential: true,
            memberships: {
              where: { status: 'ACTIVE' },
            },
            userRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: { include: { permission: true } },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        });
      },
    );
  }

  async findTenantUserWithCredential(tenantId: string, email: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      return tx.user.findUnique({
        where: { tenantId_email: { tenantId, email } },
        include: {
          credential: true,
          memberships: {
            where: { tenantId, status: 'ACTIVE' },
          },
          userRoles: {
            where: { tenantId },
            include: {
              role: {
                include: {
                  rolePermissions: { include: { permission: true } },
                },
              },
            },
          },
        },
      });
    });
  }

  async findTenantUserById(tenantId: string, userId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      return tx.user.findUnique({
        where: { id: userId },
        include: {
          userRoles: {
            where: { tenantId },
            include: {
              role: {
                include: {
                  rolePermissions: { include: { permission: true } },
                },
              },
            },
          },
        },
      });
    });
  }

  async getPlatformPermissions(): Promise<string[]> {
    const role = await this.prisma.db.role.findFirst({
      where: { key: SystemRoles.PLATFORM_SUPER_ADMIN, tenantId: null },
      include: {
        rolePermissions: { include: { permission: true } },
      },
    });
    if (!role) {
      return [...SYSTEM_ROLE_PERMISSIONS[SystemRoles.PLATFORM_SUPER_ADMIN]];
    }
    return role.rolePermissions.map((rp) => rp.permission.key);
  }

  createPlatformSession(input: {
    platformUserId: string;
    userAgent?: string;
    ipAddress?: string;
    expiresAt: Date;
  }) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        return tx.session.create({
          data: {
            platformUserId: input.platformUserId,
            userAgent: input.userAgent,
            ipAddress: input.ipAddress,
            expiresAt: input.expiresAt,
          },
        });
      },
    );
  }

  createTenantSession(input: {
    userId: string;
    tenantId: string;
    userAgent?: string;
    ipAddress?: string;
    expiresAt: Date;
  }) {
    return this.tenantContext.runWithContext(
      { tenantId: input.tenantId, isPlatformAdmin: false },
      async (tx) => {
        return tx.session.create({
          data: {
            userId: input.userId,
            tenantId: input.tenantId,
            userAgent: input.userAgent,
            ipAddress: input.ipAddress,
            expiresAt: input.expiresAt,
          },
        });
      },
    );
  }

  storeRefreshToken(input: {
    tokenHash: string;
    familyId: string;
    sessionId: string;
    userId?: string;
    platformUserId?: string;
    tenantId?: string | null;
    expiresAt: Date;
    isPlatformAdmin: boolean;
  }) {
    return this.tenantContext.runWithContext(
      {
        tenantId: input.tenantId ?? null,
        isPlatformAdmin: input.isPlatformAdmin,
      },
      async (tx) => {
        return tx.refreshToken.create({
          data: {
            tokenHash: input.tokenHash,
            familyId: input.familyId,
            sessionId: input.sessionId,
            userId: input.userId,
            platformUserId: input.platformUserId,
            tenantId: input.tenantId ?? null,
            expiresAt: input.expiresAt,
          },
        });
      },
    );
  }

  async findRefreshTokenByHash(tokenHash: string) {
    // Lookup across tenants — use platform bypass for token resolution
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        return tx.refreshToken.findUnique({
          where: { tokenHash },
          include: { session: true },
        });
      },
    );
  }

  async revokeRefreshFamily(familyId: string) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        await tx.refreshToken.updateMany({
          where: { familyId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      },
    );
  }

  async rotateRefreshToken(input: {
    oldHash: string;
    newHash: string;
    familyId: string;
    sessionId: string;
    userId?: string;
    platformUserId?: string;
    tenantId?: string | null;
    expiresAt: Date;
    isPlatformAdmin: boolean;
  }) {
    return this.tenantContext.runWithContext(
      {
        tenantId: input.tenantId ?? null,
        isPlatformAdmin: input.isPlatformAdmin,
      },
      async (tx) => {
        await tx.refreshToken.update({
          where: { tokenHash: input.oldHash },
          data: {
            revokedAt: new Date(),
            replacedByHash: input.newHash,
          },
        });
        return tx.refreshToken.create({
          data: {
            tokenHash: input.newHash,
            familyId: input.familyId,
            sessionId: input.sessionId,
            userId: input.userId,
            platformUserId: input.platformUserId,
            tenantId: input.tenantId ?? null,
            expiresAt: input.expiresAt,
          },
        });
      },
    );
  }

  async revokeSession(sessionId: string) {
    return this.tenantContext.runWithContext(
      { tenantId: null, isPlatformAdmin: true },
      async (tx) => {
        await tx.session.update({
          where: { id: sessionId },
          data: { revokedAt: new Date() },
        });
        await tx.refreshToken.updateMany({
          where: { sessionId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      },
    );
  }

  touchPlatformLogin(id: string) {
    return this.prisma.db.platformUser.update({
      where: { id },
      data: { lastLoginAt: new Date() },
    });
  }

  touchTenantLogin(tenantId: string, userId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { lastLoginAt: new Date() },
      });
    });
  }

  writeAudit(input: {
    action: string;
    actorType: 'PLATFORM_USER' | 'TENANT_USER' | 'SYSTEM';
    actorUserId?: string;
    actorPlatformId?: string;
    tenantId?: string | null;
    metadata?: Prisma.InputJsonValue;
    ipAddress?: string;
  }) {
    return this.tenantContext.runWithContext(
      {
        tenantId: input.tenantId ?? null,
        isPlatformAdmin: input.actorType === 'PLATFORM_USER',
      },
      async (tx) => {
        await tx.auditLog.create({
          data: {
            action: input.action,
            actorType: input.actorType,
            actorUserId: input.actorUserId,
            actorPlatformId: input.actorPlatformId,
            tenantId: input.tenantId ?? null,
            metadata: input.metadata ?? {},
            ipAddress: input.ipAddress,
            resource: 'auth',
          },
        });
      },
    );
  }
}
