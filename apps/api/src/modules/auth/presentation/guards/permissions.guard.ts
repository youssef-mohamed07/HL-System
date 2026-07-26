import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasPermission, type AuthenticatedUser } from '@hl/auth';
import { ErrorCodes } from '@hl/shared';
import {
  PERMISSIONS_KEY,
  PERMISSIONS_MODE_KEY,
} from '../../../../common/decorators/permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const mode =
      this.reflector.getAllAndOverride<'all' | 'any'>(PERMISSIONS_MODE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'all';

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Missing authenticated user',
      });
    }

    const allowed = hasPermission(user.permissions, required, mode);
    if (!allowed) {
      throw new ForbiddenException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Insufficient permissions',
      });
    }
    return true;
  }
}
