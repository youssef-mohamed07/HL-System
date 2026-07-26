import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { RedisService } from '../../../infrastructure/redis/redis.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async check() {
    const checks: Record<string, 'up' | 'down'> = {
      api: 'up',
      database: 'down',
      redis: 'down',
    };

    try {
      await this.prisma.db.$queryRaw`SELECT 1`;
      checks.database = 'up';
    } catch {
      checks.database = 'down';
    }

    try {
      const pong = await this.redis.raw.ping();
      checks.redis = pong === 'PONG' ? 'up' : 'down';
    } catch {
      checks.redis = 'down';
    }

    const healthy = Object.values(checks).every((v) => v === 'up');
    return { status: healthy ? 'ok' : 'degraded', checks };
  }
}
