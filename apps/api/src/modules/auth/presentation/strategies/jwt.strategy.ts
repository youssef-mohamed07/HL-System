import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { loadApiEnv } from '@hl/config';
import { RoleAudience, RoleScope, type AuthenticatedUser, type JwtPayload } from '@hl/auth';
import { AuthRepository } from '../../infrastructure/auth.repository';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly repo: AuthRepository) {
    const env = loadApiEnv();
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: env.JWT_ACCESS_SECRET,
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const session = await this.repo.findSessionById(payload.sessionId);
    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Session is no longer active');
    }

    if (payload.roleScope === RoleScope.PLATFORM) {
      const platformUser = await this.repo.findPlatformUserById(payload.sub);
      if (!platformUser?.isActive) throw new UnauthorizedException();
      return {
        id: payload.sub,
        email: platformUser.email,
        tenantId: null,
        roleScope: RoleScope.PLATFORM,
        audience: RoleAudience.INTERNAL,
        permissions: await this.repo.getPlatformPermissions(),
        roles: payload.roles ?? [],
        sessionId: payload.sessionId,
        membershipId: null,
        isPlatformAdmin: true,
      };
    }

    if (!payload.tenantId) throw new UnauthorizedException();
    const user = await this.repo.findTenantUserById(payload.tenantId, payload.sub);
    if (!user?.isActive) throw new UnauthorizedException();
    const audiences = new Set(user.userRoles.map((ur) => ur.role.audience));
    if (audiences.size > 1) {
      throw new UnauthorizedException('Internal and client roles cannot be combined');
    }

    return {
      id: payload.sub,
      email: user.email,
      tenantId: payload.tenantId ?? null,
      roleScope: payload.roleScope,
      audience: audiences.has(RoleAudience.CLIENT) ? RoleAudience.CLIENT : RoleAudience.INTERNAL,
      permissions: [
        ...new Set(
          user.userRoles.flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.key)),
        ),
      ],
      roles: [...new Set(user.userRoles.map((ur) => ur.role.key))],
      sessionId: payload.sessionId,
      membershipId: payload.membershipId ?? null,
      isPlatformAdmin: false,
    };
  }
}
