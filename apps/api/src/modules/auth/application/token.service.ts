import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { loadApiEnv } from '@hl/config';
import type { JwtPayload } from '@hl/auth';
import type { AuthTokens } from '../domain/auth.types';

@Injectable()
export class TokenService {
  private readonly env = loadApiEnv();

  constructor(private readonly jwt: JwtService) {}

  signAccessToken(payload: JwtPayload): string {
    return this.jwt.sign(payload, {
      secret: this.env.JWT_ACCESS_SECRET,
      expiresIn: this.env.JWT_ACCESS_EXPIRES_IN,
    });
  }

  verifyAccessToken(token: string): JwtPayload {
    return this.jwt.verify<JwtPayload>(token, {
      secret: this.env.JWT_ACCESS_SECRET,
    });
  }

  generateRefreshToken(): { raw: string; hash: string; familyId: string } {
    const raw = randomBytes(48).toString('base64url');
    return {
      raw,
      hash: this.hashToken(raw),
      familyId: randomUUID(),
    };
  }

  hashToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  buildTokenPair(accessPayload: JwtPayload, refreshRaw: string): AuthTokens {
    return {
      accessToken: this.signAccessToken(accessPayload),
      refreshToken: refreshRaw,
      expiresIn: this.env.JWT_ACCESS_EXPIRES_IN,
    };
  }

  refreshExpiresAt(): Date {
    const match = /^(\d+)([smhd])$/.exec(this.env.JWT_REFRESH_EXPIRES_IN);
    const amount = match ? Number(match[1]) : 7;
    const unit = match?.[2] ?? 'd';
    const ms =
      unit === 's'
        ? amount * 1000
        : unit === 'm'
          ? amount * 60_000
          : unit === 'h'
            ? amount * 3_600_000
            : amount * 86_400_000;
    return new Date(Date.now() + ms);
  }
}
