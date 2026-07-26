import { Injectable } from '@nestjs/common';
import { SYSTEM_ROLE_PERMISSIONS, type RoleAudienceValue, type SystemRole } from '@hl/auth';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

@Injectable()
export class RbacRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  listPermissions() {
    return this.prisma.db.permission.findMany({
      orderBy: { key: 'asc' },
      select: { id: true, key: true, description: true },
    });
  }

  listTenantRoles(tenantId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      return tx.role.findMany({
        where: { tenantId },
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { userRoles: true } },
          userRoles: {
            take: 6,
            orderBy: { createdAt: 'asc' },
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  firstName: true,
                  lastName: true,
                  isActive: true,
                },
              },
            },
          },
        },
        orderBy: { name: 'asc' },
      });
    });
  }

  async createRole(
    tenantId: string,
    input: {
      key: string;
      name: string;
      description?: string;
      audience: RoleAudienceValue;
      permissionKeys: string[];
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const existing = await tx.role.findFirst({
        where: { tenantId, key: input.key },
      });
      if (existing) return { error: 'DUPLICATE_KEY' as const };
      const permissions = await tx.permission.findMany({
        where: { key: { in: input.permissionKeys } },
      });
      const role = await tx.role.create({
        data: {
          tenantId,
          key: input.key,
          name: input.name,
          description: input.description,
          scope: 'TENANT',
          audience: input.audience,
          isSystem: false,
          rolePermissions: {
            create: permissions.map((permission) => ({
              permissionId: permission.id,
            })),
          },
        },
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { userRoles: true } },
        },
      });
      return { role };
    });
  }

  async updateRole(
    tenantId: string,
    roleId: string,
    input: {
      name?: string;
      description?: string | null;
      audience?: RoleAudienceValue;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const role = await tx.role.findFirst({
        where: { id: roleId, tenantId },
        include: { userRoles: true },
      });
      if (!role) return { error: 'NOT_FOUND' as const };
      if (role.key === 'TENANT_ADMIN' && input.audience === 'CLIENT') {
        return { error: 'PROTECTED' as const };
      }
      if (input.audience && input.audience !== role.audience && role.userRoles.length) {
        return { error: 'ROLE_IN_USE' as const };
      }
      const updated = await tx.role.update({
        where: { id: roleId },
        data: {
          ...(input.name ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.audience ? { audience: input.audience } : {}),
        },
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { userRoles: true } },
        },
      });
      return { role: updated };
    });
  }

  async deleteRole(tenantId: string, roleId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const role = await tx.role.findFirst({
        where: { id: roleId, tenantId },
        include: { _count: { select: { userRoles: true } } },
      });
      if (!role) return { error: 'NOT_FOUND' as const };
      if (role.isSystem) return { error: 'SYSTEM_ROLE' as const };
      if (role._count.userRoles > 0) return { error: 'ROLE_IN_USE' as const };
      await tx.role.delete({ where: { id: roleId } });
      return { ok: true as const };
    });
  }

  async resetRoleToPreset(tenantId: string, roleId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const role = await tx.role.findFirst({ where: { id: roleId, tenantId } });
      if (!role) return { error: 'NOT_FOUND' as const };
      if (!role.isSystem || !(role.key in SYSTEM_ROLE_PERMISSIONS)) {
        return { error: 'NOT_SYSTEM_ROLE' as const };
      }
      const keys = SYSTEM_ROLE_PERMISSIONS[role.key as SystemRole];
      const permissions = await tx.permission.findMany({
        where: { key: { in: [...keys] } },
      });
      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (permissions.length) {
        await tx.rolePermission.createMany({
          data: permissions.map((permission) => ({
            roleId,
            permissionId: permission.id,
          })),
        });
      }
      const affectedUserIds = (
        await tx.userRole.findMany({
          where: { roleId, tenantId },
          select: { userId: true },
        })
      ).map((row) => row.userId);
      if (affectedUserIds.length) {
        await tx.session.updateMany({
          where: { tenantId, userId: { in: affectedUserIds }, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return { ok: true as const };
    });
  }

  async setRolePermissions(tenantId: string, roleId: string, permissionKeys: string[]) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const role = await tx.role.findFirst({ where: { id: roleId, tenantId } });
      if (!role) return null;
      const affectedUserIds = (
        await tx.userRole.findMany({
          where: { roleId, tenantId },
          select: { userId: true },
        })
      ).map((row) => row.userId);
      const permissions = await tx.permission.findMany({
        where: { key: { in: permissionKeys } },
      });
      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (permissions.length) {
        await tx.rolePermission.createMany({
          data: permissions.map((p) => ({ roleId, permissionId: p.id })),
        });
      }
      if (affectedUserIds.length) {
        await tx.session.updateMany({
          where: { tenantId, userId: { in: affectedUserIds }, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return tx.role.findFirst({
        where: { id: roleId },
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { userRoles: true } },
          userRoles: {
            take: 6,
            orderBy: { createdAt: 'asc' },
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  firstName: true,
                  lastName: true,
                  isActive: true,
                },
              },
            },
          },
        },
      });
    });
  }

  listRoleUsers(tenantId: string, roleId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const role = await tx.role.findFirst({ where: { id: roleId, tenantId } });
      if (!role) return null;
      const rows = await tx.userRole.findMany({
        where: { roleId, tenantId },
        orderBy: { createdAt: 'asc' },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              isActive: true,
            },
          },
        },
      });
      return { role, users: rows.map((r) => ({ assignmentId: r.id, ...r.user })) };
    });
  }

  listTenantUsersWithRoles(tenantId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      return tx.user.findMany({
        where: { tenantId },
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          isActive: true,
          userRoles: {
            include: {
              role: {
                select: { id: true, key: true, name: true, audience: true },
              },
            },
          },
          clientAccess: {
            select: {
              clientId: true,
              client: { select: { id: true, name: true } },
            },
          },
        },
      });
    });
  }

  async assignUserToRole(tenantId: string, roleId: string, userId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const role = await tx.role.findFirst({ where: { id: roleId, tenantId } });
      const user = await tx.user.findFirst({ where: { id: userId, tenantId } });
      if (!role || !user) return null;
      const assigned = await tx.userRole.findMany({
        where: { userId, tenantId },
        include: { role: { select: { audience: true } } },
      });
      if (assigned.some((row) => row.role.audience !== role.audience)) {
        return { error: 'MIXED_AUDIENCE' as const };
      }
      await tx.userRole.upsert({
        where: { userId_roleId: { userId, roleId } },
        create: { userId, roleId, tenantId },
        update: {},
      });
      await tx.session.updateMany({
        where: { tenantId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return { ok: true as const };
    });
  }

  async removeUserFromRole(tenantId: string, roleId: string, userId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const role = await tx.role.findFirst({ where: { id: roleId, tenantId } });
      if (!role) return { ok: false as const, reason: 'ROLE_NOT_FOUND' as const };

      if (role.key === 'TENANT_ADMIN') {
        const adminCount = await tx.userRole.count({
          where: { roleId, tenantId },
        });
        if (adminCount <= 1) {
          return { ok: false as const, reason: 'LAST_ADMIN' as const };
        }
      }

      await tx.userRole.deleteMany({ where: { roleId, userId, tenantId } });
      await tx.session.updateMany({
        where: { tenantId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return { ok: true as const };
    });
  }

  async setUserRoles(tenantId: string, userId: string, roleIds: string[]) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const user = await tx.user.findFirst({ where: { id: userId, tenantId } });
      if (!user) return null;

      const roles = await tx.role.findMany({
        where: { tenantId, id: { in: roleIds } },
      });
      const allowedIds = new Set(roles.map((r) => r.id));
      const audiences = new Set(roles.map((role) => role.audience));
      if (audiences.size > 1) {
        return { error: 'MIXED_AUDIENCE' as const };
      }

      const tenantAdmin = await tx.role.findFirst({
        where: { tenantId, key: 'TENANT_ADMIN' },
      });
      if (tenantAdmin) {
        const currentlyAdmin = await tx.userRole.findFirst({
          where: { userId, roleId: tenantAdmin.id, tenantId },
        });
        const keepingAdmin = allowedIds.has(tenantAdmin.id);
        if (currentlyAdmin && !keepingAdmin) {
          const adminCount = await tx.userRole.count({
            where: { roleId: tenantAdmin.id, tenantId },
          });
          if (adminCount <= 1) {
            return { error: 'LAST_ADMIN' as const };
          }
        }
      }

      await tx.userRole.deleteMany({ where: { userId, tenantId } });
      if (allowedIds.size) {
        await tx.userRole.createMany({
          data: [...allowedIds].map((roleId) => ({ userId, roleId, tenantId })),
        });
      }
      await tx.session.updateMany({
        where: { tenantId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      return tx.user.findFirst({
        where: { id: userId, tenantId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          isActive: true,
          userRoles: {
            include: {
              role: {
                select: { id: true, key: true, name: true, audience: true },
              },
            },
          },
          clientAccess: {
            select: {
              clientId: true,
              client: { select: { id: true, name: true } },
            },
          },
        },
      });
    });
  }

  async setUserClientAccess(tenantId: string, userId: string, clientIds: string[]) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const user = await tx.user.findFirst({
        where: { id: userId, tenantId },
        include: {
          userRoles: { include: { role: { select: { audience: true } } } },
        },
      });
      if (!user) return { error: 'NOT_FOUND' as const };
      const isClient = user.userRoles.some((row) => row.role.audience === 'CLIENT');
      if (!isClient && clientIds.length) return { error: 'INTERNAL_USER' as const };
      const validClients = await tx.crmClient.findMany({
        where: { tenantId, id: { in: clientIds }, deletedAt: null },
        select: { id: true },
      });
      if (validClients.length !== new Set(clientIds).size) {
        return { error: 'INVALID_CLIENT' as const };
      }
      await tx.clientUserAccess.deleteMany({ where: { tenantId, userId } });
      if (validClients.length) {
        await tx.clientUserAccess.createMany({
          data: validClients.map((client) => ({
            tenantId,
            userId,
            clientId: client.id,
          })),
        });
      }
      return { ok: true as const };
    });
  }
}
