import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';

const STATUSES = [
  'DISCOVERY',
  'WIREFRAMES',
  'UI',
  'DEVELOPMENT',
  'QA',
  'DEPLOYMENT',
  'LIVE',
  'ARCHIVED',
] as const;

@Injectable()
export class WebsitesService {
  constructor(private readonly tenantContext: TenantContextService) {}

  meta() {
    return {
      statuses: [...STATUSES],
      sections: [
        'pages',
        'sitemap',
        'wireframes',
        'ui',
        'development',
        'qa',
        'bugs',
        'deployment',
        'hosting',
        'domain',
        'cms',
        'seo',
      ],
    };
  }

  private async resolveClientId(
    tx: any,
    user: AuthenticatedUser,
    tenantId: string,
    clientId?: string,
  ): Promise<string | null> {
    if (isExternalClient(user)) {
      const resolved = await resolveExternalClientId(tx, user, tenantId);
      if (!resolved) throw new ForbiddenException('Unable to resolve client');
      if (clientId && clientId !== resolved) {
        throw new ForbiddenException('Cannot access another client');
      }
      return resolved;
    }
    return clientId ?? null;
  }

  private serialize(ws: any) {
    const pages = Array.isArray(ws.pages) ? ws.pages : [];
    const sitemap = Array.isArray(ws.sitemap) ? ws.sitemap : [];
    const wireframes = Array.isArray(ws.wireframes) ? ws.wireframes : [];
    return {
      id: ws.id,
      clientId: ws.clientId,
      projectId: ws.projectId,
      name: ws.name,
      status: ws.status,
      pages,
      sitemap,
      wireframes,
      ui: ws.ui ?? {},
      development: ws.development ?? {},
      qa: ws.qa ?? {},
      deployment: ws.deployment ?? {},
      hosting: ws.hosting ?? {},
      domain: ws.domain ?? {},
      cms: ws.cms ?? {},
      seo: ws.seo ?? {},
      notes: ws.notes ?? null,
      counts: {
        pages: pages.length,
        sitemap: sitemap.length,
        wireframes: wireframes.length,
      },
      createdAt: ws.createdAt ? new Date(ws.createdAt).toISOString() : null,
      updatedAt: ws.updatedAt ? new Date(ws.updatedAt).toISOString() : null,
      client: ws.client ? { id: ws.client.id, name: ws.client.name } : null,
      project: ws.project ? { id: ws.project.id, name: ws.project.name } : null,
    };
  }

  async summary(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, clientId);
      const where = {
        tenantId,
        deletedAt: null,
        ...(resolved ? { clientId: resolved } : {}),
      };
      const [total, byStatus, openBugs] = await Promise.all([
        (tx as any).websiteWorkspace.count({ where }),
        (tx as any).websiteWorkspace.groupBy({
          by: ['status'],
          where,
          _count: { _all: true },
        }),
        tx.supportTicket.count({
          where: {
            tenantId,
            deletedAt: null,
            status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_ON_CLIENT'] as any },
            OR: [
              { category: 'BUG' },
              { subject: { contains: 'website', mode: 'insensitive' } },
              { subject: { contains: 'web ', mode: 'insensitive' } },
              { subject: { contains: 'bug', mode: 'insensitive' } },
            ],
            ...(resolved ? { clientId: resolved } : {}),
          },
        }),
      ]);
      return sanitizeForClient(user, {
        total,
        openBugs,
        byStatus: Object.fromEntries((byStatus as any[]).map((r) => [r.status, r._count._all])),
      });
    });
  }

  async list(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, clientId);
      const items = await (tx as any).websiteWorkspace.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(resolved ? { clientId: resolved } : {}),
        },
        include: {
          client: { select: { id: true, name: true } },
          project: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'desc' },
      });
      return sanitizeForClient(user, {
        items: (items as any[]).map((w) => this.serialize(w)),
      });
    });
  }

  async get(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const ws = await (tx as any).websiteWorkspace.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: {
          client: { select: { id: true, name: true } },
          project: { select: { id: true, name: true } },
        },
      });
      if (!ws) throw new NotFoundException('Website workspace not found');
      if (isExternalClient(user)) {
        const resolved = await resolveExternalClientId(tx, user, tenantId);
        if (!resolved || ws.clientId !== resolved) {
          throw new ForbiddenException('Cannot access this workspace');
        }
      }
      return sanitizeForClient(user, this.serialize(ws));
    });
  }

  async upsert(
    user: AuthenticatedUser,
    dto: {
      clientId?: string;
      projectId?: string;
      name?: string;
      status?: string;
      pages?: unknown;
      sitemap?: unknown;
      wireframes?: unknown;
      ui?: unknown;
      development?: unknown;
      qa?: unknown;
      deployment?: unknown;
      hosting?: unknown;
      domain?: unknown;
      cms?: unknown;
      seo?: unknown;
      notes?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const uid = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, dto.clientId);
      if (!resolved) throw new ForbiddenException('clientId is required');
      const name = (dto.name ?? 'Primary website').trim();
      const existing = await (tx as any).websiteWorkspace.findFirst({
        where: { tenantId, clientId: resolved, name, deletedAt: null },
      });

      const data = {
        projectId: dto.projectId ?? existing?.projectId ?? null,
        status: (dto.status as never) ?? existing?.status ?? 'DISCOVERY',
        pages: (dto.pages ?? existing?.pages ?? []) as any,
        sitemap: (dto.sitemap ?? existing?.sitemap ?? []) as any,
        wireframes: (dto.wireframes ?? existing?.wireframes ?? []) as any,
        ui: (dto.ui ?? existing?.ui ?? {}) as any,
        development: (dto.development ?? existing?.development ?? {}) as any,
        qa: (dto.qa ?? existing?.qa ?? {}) as any,
        deployment: (dto.deployment ?? existing?.deployment ?? {}) as any,
        hosting: (dto.hosting ?? existing?.hosting ?? {}) as any,
        domain: (dto.domain ?? existing?.domain ?? {}) as any,
        cms: (dto.cms ?? existing?.cms ?? {}) as any,
        seo: (dto.seo ?? existing?.seo ?? {}) as any,
        notes: dto.notes ?? existing?.notes ?? null,
        updatedById: uid,
      };

      const ws = existing
        ? await (tx as any).websiteWorkspace.update({
            where: { id: existing.id },
            data,
            include: {
              client: { select: { id: true, name: true } },
              project: { select: { id: true, name: true } },
            },
          })
        : await (tx as any).websiteWorkspace.create({
            data: {
              tenantId,
              clientId: resolved,
              name,
              ...data,
              createdById: uid,
            },
            include: {
              client: { select: { id: true, name: true } },
              project: { select: { id: true, name: true } },
            },
          });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorType: 'TENANT_USER',
          actorUserId: uid,
          action: existing ? 'website.workspace.update' : 'website.workspace.create',
          resource: 'website_workspace',
          resourceId: ws.id,
          metadata: { clientId: resolved, name },
        },
      });

      return sanitizeForClient(user, this.serialize(ws));
    });
  }

  async patch(
    user: AuthenticatedUser,
    id: string,
    dto: {
      name?: string;
      projectId?: string;
      status?: string;
      pages?: unknown;
      sitemap?: unknown;
      wireframes?: unknown;
      ui?: unknown;
      development?: unknown;
      qa?: unknown;
      deployment?: unknown;
      hosting?: unknown;
      domain?: unknown;
      cms?: unknown;
      seo?: unknown;
      notes?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const uid = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const ws = await (tx as any).websiteWorkspace.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!ws) throw new NotFoundException('Website workspace not found');
      if (isExternalClient(user)) {
        const resolved = await resolveExternalClientId(tx, user, tenantId);
        if (!resolved || ws.clientId !== resolved) {
          throw new ForbiddenException('Cannot access this workspace');
        }
      }

      const data: Record<string, unknown> = { updatedById: uid };
      if (dto.name !== undefined) data.name = dto.name.trim();
      if (dto.projectId !== undefined) data.projectId = dto.projectId;
      if (dto.status !== undefined) data.status = dto.status;
      if (dto.pages !== undefined) data.pages = dto.pages;
      if (dto.sitemap !== undefined) data.sitemap = dto.sitemap;
      if (dto.wireframes !== undefined) data.wireframes = dto.wireframes;
      if (dto.ui !== undefined) data.ui = dto.ui;
      if (dto.development !== undefined) data.development = dto.development;
      if (dto.qa !== undefined) data.qa = dto.qa;
      if (dto.deployment !== undefined) data.deployment = dto.deployment;
      if (dto.hosting !== undefined) data.hosting = dto.hosting;
      if (dto.domain !== undefined) data.domain = dto.domain;
      if (dto.cms !== undefined) data.cms = dto.cms;
      if (dto.seo !== undefined) data.seo = dto.seo;
      if (dto.notes !== undefined) data.notes = dto.notes;

      const updated = await (tx as any).websiteWorkspace.update({
        where: { id },
        data,
        include: {
          client: { select: { id: true, name: true } },
          project: { select: { id: true, name: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorType: 'TENANT_USER',
          actorUserId: uid,
          action: 'website.workspace.update',
          resource: 'website_workspace',
          resourceId: id,
          metadata: { fields: Object.keys(dto) },
        },
      });

      return sanitizeForClient(user, this.serialize(updated));
    });
  }

  async bugs(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, clientId);
      const items = await tx.supportTicket.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(resolved ? { clientId: resolved } : {}),
          OR: [
            { category: 'BUG' },
            { subject: { contains: 'website', mode: 'insensitive' } },
            { subject: { contains: 'web ', mode: 'insensitive' } },
            { subject: { contains: 'bug', mode: 'insensitive' } },
            { subject: { contains: 'qa', mode: 'insensitive' } },
          ],
        },
        include: {
          client: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 40,
      });
      return sanitizeForClient(user, {
        items: items.map((t) => ({
          id: t.id,
          subject: t.subject,
          status: t.status,
          priority: t.priority,
          client: t.client,
          href: `/app/support`,
        })),
      });
    });
  }
}
