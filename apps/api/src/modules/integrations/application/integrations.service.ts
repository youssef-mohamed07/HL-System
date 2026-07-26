import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { tenantIdOf } from '../../agency/agency.helpers';

const PROVIDERS = [
  'GOOGLE_CALENDAR',
  'OUTLOOK',
  'META',
  'TIKTOK',
  'LINKEDIN',
  'STRIPE',
  'SLACK',
  'WHATSAPP',
  'QUICKBOOKS',
  'PENNYLANE',
  'ZOOM',
  'GOOGLE_MEET',
  'TEAMS',
] as const;

@Injectable()
export class IntegrationsService {
  constructor(private readonly tenantContext: TenantContextService) {}

  async list(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const rows = await tx.tenantIntegration.findMany({ where: { tenantId } });
      const byProvider = new Map(rows.map((r) => [r.provider, r]));
      return PROVIDERS.map((provider) => {
        const row = byProvider.get(provider);
        return {
          provider,
          status: row?.status ?? 'DISCONNECTED',
          connectedAt: row?.connectedAt ?? null,
          lastSyncAt: row?.lastSyncAt ?? null,
          lastError: row?.lastError ?? null,
          metadata: row?.metadata ?? {},
        };
      });
    });
  }

  connect(user: AuthenticatedUser, provider: string, credentials: object = {}) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.tenantIntegration.upsert({
        where: { tenantId_provider: { tenantId, provider: provider as any } },
        create: {
          tenantId,
          provider: provider as any,
          status: 'CONNECTED',
          credentials,
          connectedAt: new Date(),
          metadata: { stub: true, note: 'OAuth adapter placeholder — Phase 9' },
        },
        update: {
          status: 'CONNECTED',
          credentials,
          connectedAt: new Date(),
          lastError: null,
          metadata: { stub: true, note: 'OAuth adapter placeholder — Phase 9' },
        },
      }),
    );
  }

  disconnect(user: AuthenticatedUser, provider: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.tenantIntegration.upsert({
        where: { tenantId_provider: { tenantId, provider: provider as any } },
        create: {
          tenantId,
          provider: provider as any,
          status: 'DISCONNECTED',
          credentials: {},
        },
        update: {
          status: 'DISCONNECTED',
          credentials: {},
          connectedAt: null,
        },
      }),
    );
  }

  /** Stub sync hooks for calendar / publish / payments */
  async sync(user: AuthenticatedUser, provider: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const row = await tx.tenantIntegration
        .update({
          where: { tenantId_provider: { tenantId, provider: provider as any } },
          data: { lastSyncAt: new Date(), lastError: null },
        })
        .catch(() => null);
      return {
        provider,
        ok: Boolean(row),
        message: row ? `Synced ${provider} (adapter stub)` : `Connect ${provider} before syncing`,
      };
    });
  }
}
