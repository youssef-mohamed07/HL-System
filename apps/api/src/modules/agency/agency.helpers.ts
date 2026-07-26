import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { ErrorCodes } from '@hl/shared';

export function tenantIdOf(user: AuthenticatedUser): string {
  if (!user.tenantId) {
    throw new ForbiddenException({
      code: ErrorCodes.TENANT_REQUIRED,
      message: 'Tenant context required',
    });
  }
  return user.tenantId;
}

export function userIdOf(user: AuthenticatedUser): string {
  if (!user.id) {
    throw new ForbiddenException({
      code: ErrorCodes.UNAUTHORIZED,
      message: 'User required',
    });
  }
  return user.id;
}
