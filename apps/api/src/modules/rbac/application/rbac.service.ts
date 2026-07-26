import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser, RoleAudienceValue } from '@hl/auth';
import { ErrorCodes } from '@hl/shared';
import { RbacRepository } from '../infrastructure/rbac.repository';

@Injectable()
export class RbacService {
  constructor(private readonly repo: RbacRepository) {}

  private requireTenant(user: AuthenticatedUser) {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.TENANT_REQUIRED,
        message: 'Tenant context required',
      });
    }
    return user.tenantId;
  }

  listPermissions() {
    return this.repo.listPermissions();
  }

  listRoles(user: AuthenticatedUser) {
    return this.repo.listTenantRoles(this.requireTenant(user));
  }

  listUsers(user: AuthenticatedUser) {
    return this.repo.listTenantUsersWithRoles(this.requireTenant(user));
  }

  async createRole(
    user: AuthenticatedUser,
    input: {
      name: string;
      description?: string;
      audience: RoleAudienceValue;
      permissionKeys: string[];
      duplicateFromRoleId?: string;
    },
  ) {
    const tenantId = this.requireTenant(user);
    let permissionKeys = input.permissionKeys;
    if (input.duplicateFromRoleId) {
      const roles = await this.repo.listTenantRoles(tenantId);
      const source = roles.find((role) => role.id === input.duplicateFromRoleId);
      if (!source) throw new NotFoundException('Source role not found');
      permissionKeys = source.rolePermissions.map((row) => row.permission.key);
    }
    const base =
      input.name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'CUSTOM_ROLE';
    const result = await this.repo.createRole(tenantId, {
      key: `${base}_${Date.now().toString(36).toUpperCase()}`,
      name: input.name.trim(),
      description: input.description?.trim(),
      audience: input.audience,
      permissionKeys,
    });
    if ('error' in result) {
      throw new BadRequestException('A role with this key already exists');
    }
    return result.role;
  }

  async updateRole(
    user: AuthenticatedUser,
    roleId: string,
    input: {
      name?: string;
      description?: string | null;
      audience?: RoleAudienceValue;
    },
  ) {
    const result = await this.repo.updateRole(this.requireTenant(user), roleId, input);
    if ('error' in result) {
      if (result.error === 'NOT_FOUND') throw new NotFoundException('Role not found');
      throw new BadRequestException(
        result.error === 'ROLE_IN_USE'
          ? 'Remove users from this role before changing its audience'
          : 'This protected role cannot be changed to a client role',
      );
    }
    return result.role;
  }

  async deleteRole(user: AuthenticatedUser, roleId: string) {
    const result = await this.repo.deleteRole(this.requireTenant(user), roleId);
    if ('error' in result) {
      if (result.error === 'NOT_FOUND') throw new NotFoundException('Role not found');
      throw new BadRequestException(
        result.error === 'SYSTEM_ROLE'
          ? 'System presets cannot be deleted'
          : 'Remove all users from this role before deleting it',
      );
    }
    return result;
  }

  async resetRole(user: AuthenticatedUser, roleId: string) {
    const result = await this.repo.resetRoleToPreset(this.requireTenant(user), roleId);
    if ('error' in result) {
      if (result.error === 'NOT_FOUND') throw new NotFoundException('Role not found');
      throw new BadRequestException('Only system roles have a preset');
    }
    return result;
  }

  async setRolePermissions(user: AuthenticatedUser, roleId: string, permissionKeys: string[]) {
    const role = await this.repo.setRolePermissions(
      this.requireTenant(user),
      roleId,
      permissionKeys,
    );
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  async listRoleUsers(user: AuthenticatedUser, roleId: string) {
    const result = await this.repo.listRoleUsers(this.requireTenant(user), roleId);
    if (!result) throw new NotFoundException('Role not found');
    return result;
  }

  async assignUserToRole(user: AuthenticatedUser, roleId: string, userId: string) {
    const result = await this.repo.assignUserToRole(this.requireTenant(user), roleId, userId);
    if (!result) throw new NotFoundException('Role or user not found');
    if ('error' in result && result.error === 'MIXED_AUDIENCE') {
      throw new BadRequestException('Internal and client roles cannot be combined');
    }
    return result;
  }

  async removeUserFromRole(user: AuthenticatedUser, roleId: string, userId: string) {
    const result = await this.repo.removeUserFromRole(this.requireTenant(user), roleId, userId);
    if (!result.ok) {
      if (result.reason === 'LAST_ADMIN') {
        throw new BadRequestException({
          code: ErrorCodes.VALIDATION_ERROR,
          message: 'Cannot remove the last Company Owner (Tenant Admin).',
        });
      }
      throw new NotFoundException('Role not found');
    }
    return result;
  }

  async setUserRoles(user: AuthenticatedUser, userId: string, roleIds: string[]) {
    const result = await this.repo.setUserRoles(this.requireTenant(user), userId, roleIds);
    if (!result) throw new NotFoundException('User not found');
    if ('error' in result && result.error === 'LAST_ADMIN') {
      throw new BadRequestException({
        code: ErrorCodes.VALIDATION_ERROR,
        message: 'Cannot remove the last Company Owner (Tenant Admin).',
      });
    }
    if ('error' in result && result.error === 'MIXED_AUDIENCE') {
      throw new BadRequestException('Internal and client roles cannot be combined');
    }
    return result;
  }

  async setUserClientAccess(user: AuthenticatedUser, userId: string, clientIds: string[]) {
    const result = await this.repo.setUserClientAccess(this.requireTenant(user), userId, clientIds);
    if ('error' in result) {
      if (result.error === 'NOT_FOUND') throw new NotFoundException('User not found');
      throw new BadRequestException(
        result.error === 'INTERNAL_USER'
          ? 'Only client users can be linked to clients'
          : 'One or more clients are invalid',
      );
    }
    return result;
  }
}
