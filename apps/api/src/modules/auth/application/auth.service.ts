import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ErrorCodes, TenantStatus } from '@hl/shared';
import { RoleAudience, RoleScope, SystemRoles, type RoleAudienceValue } from '@hl/auth';
import { AuthRepository } from '../infrastructure/auth.repository';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import type { AuthSessionResult } from '../domain/auth.types';
import { QueueService } from '../../../infrastructure/queue/queue.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly queue: QueueService,
  ) {}

  private resolveAudience(roleAudiences: Array<string | null | undefined>): RoleAudienceValue {
    const audiences = new Set(roleAudiences.filter(Boolean));
    if (audiences.size > 1) {
      throw new UnauthorizedException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Internal and client roles cannot be combined',
      });
    }
    return audiences.has(RoleAudience.CLIENT) ? RoleAudience.CLIENT : RoleAudience.INTERNAL;
  }

  async loginPlatform(
    email: string,
    password: string,
    meta: { userAgent?: string; ipAddress?: string },
  ): Promise<AuthSessionResult> {
    const user = await this.repo.findPlatformUserByEmail(email.toLowerCase());
    if (!user || !user.isActive) {
      throw new UnauthorizedException({
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Invalid credentials',
      });
    }

    const valid = await this.passwords.verify(user.passwordHash, password);
    if (!valid) {
      throw new UnauthorizedException({
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Invalid credentials',
      });
    }

    const permissions = await this.repo.getPlatformPermissions();
    const roles = [SystemRoles.PLATFORM_SUPER_ADMIN];
    const refresh = this.tokens.generateRefreshToken();
    const expiresAt = this.tokens.refreshExpiresAt();
    const session = await this.repo.createPlatformSession({
      platformUserId: user.id,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      expiresAt,
    });

    await this.repo.storeRefreshToken({
      tokenHash: refresh.hash,
      familyId: refresh.familyId,
      sessionId: session.id,
      platformUserId: user.id,
      tenantId: null,
      expiresAt,
      isPlatformAdmin: true,
    });

    await this.repo.touchPlatformLogin(user.id);
    await this.repo.writeAudit({
      action: 'auth.platform.login',
      actorType: 'PLATFORM_USER',
      actorPlatformId: user.id,
      ipAddress: meta.ipAddress,
    });

    const accessPayload = {
      sub: user.id,
      tenantId: null,
      roleScope: RoleScope.PLATFORM,
      audience: RoleAudience.INTERNAL,
      email: user.email,
      permissions,
      roles,
      sessionId: session.id,
      membershipId: null,
    };

    return {
      tokens: this.tokens.buildTokenPair(accessPayload, refresh.raw),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        tenantId: null,
        tenantSlug: null,
        roleScope: RoleScope.PLATFORM,
        audience: RoleAudience.INTERNAL,
        roles,
        permissions,
      },
    };
  }

  async loginTenant(
    tenantSlug: string | undefined,
    email: string,
    password: string,
    meta: { userAgent?: string; ipAddress?: string },
  ): Promise<AuthSessionResult> {
    const normalizedEmail = email.toLowerCase();

    let tenantId: string | null = null;
    if (tenantSlug?.trim()) {
      const bySlug = await this.repo.findTenantBySlug(tenantSlug.trim());
      tenantId = bySlug?.id ?? null;
      if (
        bySlug &&
        (bySlug.status === TenantStatus.SUSPENDED || bySlug.status === TenantStatus.CANCELLED)
      ) {
        throw new UnauthorizedException({
          code: ErrorCodes.TENANT_INACTIVE,
          message: 'Company is not active',
        });
      }
    }

    const user = tenantId
      ? await this.repo.findTenantUserWithCredential(tenantId, normalizedEmail)
      : await this.repo.findActiveTenantUserByEmail(normalizedEmail);

    if (!user || !user.isActive || !user.credential) {
      throw new UnauthorizedException({
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Invalid credentials',
      });
    }
    if (user.memberships.length === 0) {
      throw new UnauthorizedException({
        code: ErrorCodes.FORBIDDEN,
        message: 'Membership inactive',
      });
    }

    const resolvedTenantId = tenantId ?? user.tenantId;
    const tenantFromUser =
      'tenant' in user && user.tenant
        ? (user.tenant as { id: string; slug: string; status: string })
        : null;
    const tenantRecord = tenantFromUser ?? (await this.repo.findTenantById(resolvedTenantId));

    if (!tenantRecord) {
      throw new UnauthorizedException({
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Invalid credentials',
      });
    }
    if (
      tenantRecord.status === TenantStatus.SUSPENDED ||
      tenantRecord.status === TenantStatus.CANCELLED
    ) {
      throw new UnauthorizedException({
        code: ErrorCodes.TENANT_INACTIVE,
        message: 'Company is not active',
      });
    }

    const valid = await this.passwords.verify(user.credential.passwordHash, password);
    if (!valid) {
      throw new UnauthorizedException({
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Invalid credentials',
      });
    }

    const permissions = [
      ...new Set(
        user.userRoles.flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.key)),
      ),
    ] as string[];
    const roles = [...new Set(user.userRoles.map((ur) => ur.role.key))] as string[];
    const audience = this.resolveAudience(user.userRoles.map((ur) => ur.role.audience));

    const refresh = this.tokens.generateRefreshToken();
    const expiresAt = this.tokens.refreshExpiresAt();
    const session = await this.repo.createTenantSession({
      userId: user.id,
      tenantId: tenantRecord.id,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      expiresAt,
    });

    await this.repo.storeRefreshToken({
      tokenHash: refresh.hash,
      familyId: refresh.familyId,
      sessionId: session.id,
      userId: user.id,
      tenantId: tenantRecord.id,
      expiresAt,
      isPlatformAdmin: false,
    });

    await this.repo.touchTenantLogin(tenantRecord.id, user.id);
    await this.repo.writeAudit({
      action: 'auth.tenant.login',
      actorType: 'TENANT_USER',
      actorUserId: user.id,
      tenantId: tenantRecord.id,
      ipAddress: meta.ipAddress,
    });

    const membership = user.memberships[0];
    const accessPayload = {
      sub: user.id,
      tenantId: tenantRecord.id,
      roleScope: RoleScope.TENANT,
      audience,
      email: user.email,
      permissions,
      roles,
      sessionId: session.id,
      membershipId: membership?.id ?? null,
    };

    return {
      tokens: this.tokens.buildTokenPair(accessPayload, refresh.raw),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        tenantId: tenantRecord.id,
        tenantSlug: tenantRecord.slug,
        roleScope: RoleScope.TENANT,
        audience,
        roles,
        permissions,
      },
    };
  }

  async refresh(refreshTokenRaw: string): Promise<AuthSessionResult['tokens']> {
    const hash = this.tokens.hashToken(refreshTokenRaw);
    const stored = await this.repo.findRefreshTokenByHash(hash);

    if (!stored) {
      throw new UnauthorizedException({
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Invalid refresh token',
      });
    }

    if (stored.revokedAt) {
      await this.repo.revokeRefreshFamily(stored.familyId);
      throw new UnauthorizedException({
        code: ErrorCodes.TOKEN_REUSE_DETECTED,
        message: 'Refresh token reuse detected',
      });
    }

    if (stored.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException({
        code: ErrorCodes.TOKEN_EXPIRED,
        message: 'Refresh token expired',
      });
    }

    if (stored.session.revokedAt) {
      throw new UnauthorizedException({
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Session revoked',
      });
    }

    const next = this.tokens.generateRefreshToken();
    const isPlatform = Boolean(stored.platformUserId);
    await this.repo.rotateRefreshToken({
      oldHash: hash,
      newHash: next.hash,
      familyId: stored.familyId,
      sessionId: stored.sessionId,
      userId: stored.userId ?? undefined,
      platformUserId: stored.platformUserId ?? undefined,
      tenantId: stored.tenantId,
      expiresAt: this.tokens.refreshExpiresAt(),
      isPlatformAdmin: isPlatform,
    });

    let permissions: string[] = [];
    let roles: string[] = [];
    let audience: RoleAudienceValue = RoleAudience.INTERNAL;
    let email = 'platform@local.invalid';
    if (isPlatform) {
      permissions = await this.repo.getPlatformPermissions();
      roles = [SystemRoles.PLATFORM_SUPER_ADMIN];
      const platformUser = stored.platformUserId
        ? await this.repo.findPlatformUserById(stored.platformUserId)
        : null;
      email = platformUser?.email ?? email;
    } else if (stored.tenantId && stored.userId) {
      const user = await this.repo.findTenantUserById(stored.tenantId, stored.userId);
      permissions = user
        ? [
            ...new Set(
              user.userRoles.flatMap((ur) =>
                ur.role.rolePermissions.map((rp) => rp.permission.key),
              ),
            ),
          ]
        : [];
      roles = user ? [...new Set(user.userRoles.map((ur) => ur.role.key))] : [];
      audience = user
        ? this.resolveAudience(user.userRoles.map((ur) => ur.role.audience))
        : RoleAudience.INTERNAL;
      email = user?.email ?? email;
    }

    const accessPayload = {
      sub: (stored.userId ?? stored.platformUserId) as string,
      tenantId: stored.tenantId,
      roleScope: isPlatform ? RoleScope.PLATFORM : RoleScope.TENANT,
      audience,
      email,
      permissions,
      roles,
      sessionId: stored.sessionId,
      membershipId: null,
    };

    return this.tokens.buildTokenPair(accessPayload, next.raw);
  }

  async logout(sessionId: string): Promise<void> {
    await this.repo.revokeSession(sessionId);
  }

  async requestPasswordReset(email: string, tenantSlug?: string): Promise<{ accepted: true }> {
    const resetToken = randomUUID();
    await this.queue.enqueueEmail({
      to: email,
      subject: 'Password reset — HighLevel',
      html: `<p>Password reset requested. Token: ${resetToken}</p><p>Tenant: ${tenantSlug ?? 'platform'}</p>`,
      text: `Password reset token: ${resetToken}`,
    });
    return { accepted: true };
  }

  async acceptInvite(): Promise<never> {
    throw new ConflictException({
      code: ErrorCodes.CONFLICT,
      message: 'Invite acceptance will be implemented with user invitations',
    });
  }
}
