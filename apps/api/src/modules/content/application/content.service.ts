import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import {
  nestedProjectWhereForScope,
  isProjectVisibleToScope,
  resolveDeliveryScope,
} from '../../projects/application/client-privacy';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';

const PIPELINE_STATUSES = [
  'IDEA',
  'DRAFT',
  'IN_REVIEW',
  'APPROVED',
  'SCHEDULED',
  'PUBLISHED',
] as const;

const STUDIO_PLATFORMS = ['INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'LINKEDIN', 'X', 'THREADS'] as const;

/** Social publish providers the tenant can connect from Studio. */
const SOCIAL_PROVIDERS = ['META', 'TIKTOK', 'LINKEDIN'] as const;

const PROVIDER_PLATFORMS: Record<
  (typeof SOCIAL_PROVIDERS)[number],
  Array<(typeof STUDIO_PLATFORMS)[number]>
> = {
  META: ['INSTAGRAM', 'FACEBOOK', 'THREADS'],
  TIKTOK: ['TIKTOK'],
  LINKEDIN: ['LINKEDIN'],
};

function platformLabel(key: string) {
  if (key === 'X') return 'Twitter / X';
  return key.charAt(0) + key.slice(1).toLowerCase();
}

function providerLabel(provider: string) {
  switch (provider) {
    case 'META':
      return 'Meta (Instagram · Facebook · Threads)';
    case 'TIKTOK':
      return 'TikTok';
    case 'LINKEDIN':
      return 'LinkedIn';
    default:
      return provider.replaceAll('_', ' ');
  }
}

@Injectable()
export class ContentService {
  constructor(private readonly tenantContext: TenantContextService) {}

  private postInclude() {
    return {
      project: { select: { id: true, name: true, client: { select: { id: true, name: true } } } },
      assignee: { select: { id: true, firstName: true, lastName: true } },
    };
  }

  async meta(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const rows = await tx.tenantIntegration.findMany({
        where: {
          tenantId,
          provider: { in: [...SOCIAL_PROVIDERS] },
        },
      });
      const byProvider = new Map(rows.map((r) => [r.provider, r]));

      const accounts = SOCIAL_PROVIDERS.map((provider) => {
        const row = byProvider.get(provider);
        return {
          provider,
          label: providerLabel(provider),
          status: row?.status ?? 'DISCONNECTED',
          connectedAt: row?.connectedAt ?? null,
          platforms: PROVIDER_PLATFORMS[provider],
        };
      });

      const connected = accounts.filter((a) => a.status === 'CONNECTED');
      const platformKeys = new Set<string>();
      for (const a of connected) {
        for (const p of a.platforms) platformKeys.add(p);
      }

      const platforms = [...platformKeys].map((key) => ({
        key,
        label: platformLabel(key),
      }));

      return {
        platforms,
        accounts,
        pipeline: PIPELINE_STATUSES.map((key) => ({
          key,
          label: key.replaceAll('_', ' '),
        })),
        exports: ['json', 'csv', 'excel', 'pdf'],
      };
    });
  }

  connectSocialAccount(user: AuthenticatedUser, provider: string) {
    const key = provider.toUpperCase();
    if (!(SOCIAL_PROVIDERS as readonly string[]).includes(key)) {
      throw new BadRequestException('Unsupported social provider');
    }
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.tenantIntegration.upsert({
        where: { tenantId_provider: { tenantId, provider: key as never } },
        create: {
          tenantId,
          provider: key as never,
          status: 'CONNECTED',
          credentials: { connectedVia: 'social-studio' },
          connectedAt: new Date(),
          metadata: { note: 'Connected from Social Media Studio (OAuth stub)' },
        },
        update: {
          status: 'CONNECTED',
          credentials: { connectedVia: 'social-studio' },
          connectedAt: new Date(),
          lastError: null,
          metadata: { note: 'Connected from Social Media Studio (OAuth stub)' },
        },
      }),
    );
  }

  disconnectSocialAccount(user: AuthenticatedUser, provider: string) {
    const key = provider.toUpperCase();
    if (!(SOCIAL_PROVIDERS as readonly string[]).includes(key)) {
      throw new BadRequestException('Unsupported social provider');
    }
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.tenantIntegration.upsert({
        where: { tenantId_provider: { tenantId, provider: key as never } },
        create: {
          tenantId,
          provider: key as never,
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

  calendar(
    user: AuthenticatedUser,
    opts: { clientId?: string; platform?: string; from?: string; to?: string; campaign?: string },
  ) {
    const tenantId = tenantIdOf(user);
    const from = opts.from ? new Date(opts.from) : new Date(Date.now() - 14 * 86400000);
    const to = opts.to ? new Date(opts.to) : new Date(Date.now() + 45 * 86400000);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scope = await resolveDeliveryScope(tx, user, tenantId);
      const scoped = nestedProjectWhereForScope(scope);
      const requestedClientId =
        scope.mode === 'all' && opts.clientId ? { project: { clientId: opts.clientId } } : {};
      return tx.socialPost.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(opts.platform ? { platform: opts.platform as any } : {}),
          ...(opts.campaign ? { campaign: opts.campaign } : {}),
          ...scoped,
          ...requestedClientId,
          OR: [
            { scheduledAt: { gte: from, lte: to } },
            { scheduledAt: null, createdAt: { gte: from, lte: to } },
          ],
        },
        include: this.postInclude(),
        orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'desc' }],
        take: 400,
      });
    });
  }

  pipeline(
    user: AuthenticatedUser,
    opts: { clientId?: string; platform?: string; campaign?: string },
  ) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scope = await resolveDeliveryScope(tx, user, tenantId);
      const scoped = nestedProjectWhereForScope(scope);
      const requestedClientId =
        scope.mode === 'all' && opts.clientId ? { project: { clientId: opts.clientId } } : {};
      const posts = await tx.socialPost.findMany({
        where: {
          tenantId,
          deletedAt: null,
          status: { in: [...PIPELINE_STATUSES] },
          ...(opts.platform ? { platform: opts.platform as any } : {}),
          ...(opts.campaign ? { campaign: opts.campaign } : {}),
          ...scoped,
          ...requestedClientId,
        },
        include: this.postInclude(),
        orderBy: [{ updatedAt: 'desc' }],
        take: 400,
      });
      const columns = Object.fromEntries(
        PIPELINE_STATUSES.map((status) => [status, posts.filter((p) => p.status === status)]),
      );
      return {
        columns,
        counts: Object.fromEntries(
          PIPELINE_STATUSES.map((status) => [status, columns[status]?.length ?? 0]),
        ),
      };
    });
  }

  async moveStatus(user: AuthenticatedUser, id: string, status: string) {
    if (
      !(PIPELINE_STATUSES as readonly string[]).includes(status) &&
      status !== 'ARCHIVED' &&
      status !== 'FAILED'
    ) {
      throw new BadRequestException('Unsupported pipeline status');
    }
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const post = await tx.socialPost.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: {
          project: {
            include: { members: { where: { deletedAt: null }, select: { userId: true } } },
          },
        },
      });
      if (!post) throw new NotFoundException('Post not found');
      const scope = await resolveDeliveryScope(tx, user, tenantId);
      if (
        !isProjectVisibleToScope(scope, {
          clientId: post.project.clientId,
          members: post.project.members,
        })
      ) {
        throw new NotFoundException('Post not found');
      }

      let approvalStage = post.approvalStage;
      if (status === 'IDEA' || status === 'DRAFT') approvalStage = 'DRAFT';
      else if (status === 'IN_REVIEW') approvalStage = 'INTERNAL_REVIEW';
      else if (status === 'APPROVED' || status === 'SCHEDULED') approvalStage = 'APPROVED';
      else if (status === 'PUBLISHED') approvalStage = 'PUBLISHED';
      else if (status === 'ARCHIVED') approvalStage = 'ARCHIVED';

      return tx.socialPost.update({
        where: { id },
        data: {
          status: status as any,
          approvalStage: approvalStage as any,
          updatedById: actorId,
          ...(status === 'PUBLISHED' ? { publishedAt: new Date() } : {}),
          ...(status === 'ARCHIVED' ? { archivedAt: new Date() } : {}),
          ...(status === 'SCHEDULED' && !post.scheduledAt
            ? { scheduledAt: new Date(Date.now() + 86400000) }
            : {}),
        },
        include: this.postInclude(),
      });
    });
  }

  async reschedule(user: AuthenticatedUser, id: string, scheduledAt: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const post = await tx.socialPost.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: {
          project: {
            include: { members: { where: { deletedAt: null }, select: { userId: true } } },
          },
        },
      });
      if (!post) throw new NotFoundException('Post not found');
      const scope = await resolveDeliveryScope(tx, user, tenantId);
      if (
        !isProjectVisibleToScope(scope, {
          clientId: post.project.clientId,
          members: post.project.members,
        })
      ) {
        throw new NotFoundException('Post not found');
      }
      return tx.socialPost.update({
        where: { id },
        data: {
          scheduledAt: new Date(scheduledAt),
          status: post.status === 'PUBLISHED' ? 'PUBLISHED' : 'SCHEDULED',
          approvalStage: post.status === 'PUBLISHED' ? 'PUBLISHED' : 'APPROVED',
          updatedById: user.id,
        },
        include: this.postInclude(),
      });
    });
  }

  async upsertStudioPost(
    user: AuthenticatedUser,
    dto: {
      id?: string;
      projectId: string;
      title: string;
      platform?: string;
      caption?: string;
      hashtags?: string;
      campaign?: string;
      mediaUrl?: string;
      canvaUrl?: string;
      status?: string;
      scheduledAt?: string | null;
      assigneeId?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: dto.projectId, tenantId, deletedAt: null },
        include: { members: { where: { deletedAt: null }, select: { userId: true } } },
      });
      if (!project) throw new NotFoundException('Project not found');
      const scope = await resolveDeliveryScope(tx, user, tenantId);
      if (!isProjectVisibleToScope(scope, project)) {
        throw new NotFoundException('Project not found');
      }

      if (!dto.id && !dto.platform) {
        throw new BadRequestException('Connect an account and choose a platform');
      }

      if (dto.platform) {
        const platform = dto.platform.toUpperCase();
        if (!(STUDIO_PLATFORMS as readonly string[]).includes(platform)) {
          throw new BadRequestException('Unsupported platform');
        }
        const neededProviders = SOCIAL_PROVIDERS.filter((p) =>
          PROVIDER_PLATFORMS[p].includes(platform as (typeof STUDIO_PLATFORMS)[number]),
        );
        if (neededProviders.length) {
          const linked = await tx.tenantIntegration.findFirst({
            where: {
              tenantId,
              provider: { in: [...neededProviders] },
              status: 'CONNECTED',
            },
          });
          if (!linked) {
            throw new BadRequestException(
              `Connect ${neededProviders.map(providerLabel).join(' or ')} before posting to ${platformLabel(platform)}`,
            );
          }
        }
      }

      if (dto.id) {
        const existing = await tx.socialPost.findFirst({
          where: { id: dto.id, tenantId, deletedAt: null },
        });
        if (!existing) throw new NotFoundException('Post not found');
        return tx.socialPost.update({
          where: { id: dto.id },
          data: {
            title: dto.title,
            platform: (dto.platform as any) ?? existing.platform,
            caption: dto.caption,
            hashtags: dto.hashtags,
            campaign: dto.campaign,
            mediaUrl: dto.mediaUrl,
            canvaUrl: dto.canvaUrl,
            status: (dto.status as any) ?? existing.status,
            scheduledAt:
              dto.scheduledAt === null
                ? null
                : dto.scheduledAt
                  ? new Date(dto.scheduledAt)
                  : undefined,
            assigneeId: dto.assigneeId,
            updatedById: actorId,
          },
          include: this.postInclude(),
        });
      }

      return tx.socialPost.create({
        data: {
          tenantId,
          projectId: dto.projectId,
          title: dto.title,
          platform: (dto.platform as any) ?? 'INSTAGRAM',
          caption: dto.caption,
          hashtags: dto.hashtags,
          campaign: dto.campaign ?? 'General',
          mediaUrl: dto.mediaUrl,
          canvaUrl: dto.canvaUrl,
          status: (dto.status as any) ?? 'IDEA',
          scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
          assigneeId: dto.assigneeId ?? actorId,
          createdById: actorId,
          updatedById: actorId,
        },
        include: this.postInclude(),
      });
    });
  }

  async exportRows(user: AuthenticatedUser, opts: { clientId?: string; format?: string }) {
    const format = (opts.format || 'json').toLowerCase();
    const rows = await this.calendar(user, { clientId: opts.clientId });
    const mapped = rows.map((r) => ({
      title: r.title,
      platform: r.platform,
      status: r.status,
      campaign: r.campaign,
      scheduledAt: r.scheduledAt?.toISOString() ?? '',
      client: r.project.client?.name ?? '',
      project: r.project.name,
      caption: r.caption ?? '',
      hashtags: r.hashtags ?? '',
      mediaUrl: r.mediaUrl ?? '',
    }));

    if (format === 'csv' || format === 'excel') {
      const header = Object.keys(
        mapped[0] ?? {
          title: '',
          platform: '',
          status: '',
          campaign: '',
          scheduledAt: '',
          client: '',
          project: '',
          caption: '',
          hashtags: '',
          mediaUrl: '',
        },
      );
      const escape = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
      const lines = [
        header.join(','),
        ...mapped.map((row) => header.map((h) => escape((row as any)[h])).join(',')),
      ];
      return {
        format: format === 'excel' ? 'excel-csv' : 'csv',
        mimeType: 'text/csv',
        filename: `social-studio.${format === 'excel' ? 'csv' : 'csv'}`,
        generatedAt: new Date().toISOString(),
        count: mapped.length,
        content: lines.join('\n'),
        note:
          format === 'excel'
            ? 'Excel-compatible CSV (open in Excel / Sheets). Native XLSX export wired later.'
            : undefined,
      };
    }

    if (format === 'pdf') {
      return {
        format: 'pdf-stub',
        generatedAt: new Date().toISOString(),
        count: mapped.length,
        title: 'Social Media Studio export',
        rows: mapped,
        note: 'PDF renderer stub — payload ready for report pipeline.',
      };
    }

    return {
      format: 'json',
      generatedAt: new Date().toISOString(),
      count: mapped.length,
      rows: mapped,
      integrationsReady: ['META', 'TIKTOK', 'LINKEDIN'],
    };
  }
}
