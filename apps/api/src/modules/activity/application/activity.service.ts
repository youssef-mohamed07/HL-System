import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { tenantIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';

export type TimelineSource = 'crm' | 'approval' | 'ticket' | 'audit';

export type TimelineItem = {
  id: string;
  source: TimelineSource;
  type: string;
  title: string;
  body?: string | null;
  href?: string | null;
  occurredAt: string;
  client?: { id: string; name: string } | null;
  actor?: { id: string; firstName: string; lastName: string } | null;
};

@Injectable()
export class ActivityService {
  constructor(private readonly tenantContext: TenantContextService) {}

  meta(user: AuthenticatedUser) {
    const client = isExternalClient(user);
    return {
      sources: [
        { key: 'crm', label: 'CRM' },
        { key: 'approval', label: 'Approvals' },
        { key: 'ticket', label: 'Help Desk' },
        ...(client ? [] : [{ key: 'audit', label: 'System audit' }]),
      ],
      defaultSources: client ? ['crm', 'approval', 'ticket'] : ['crm', 'approval', 'ticket'],
      crmTypes: [
        'CALL',
        'EMAIL',
        'MEETING',
        'WHATSAPP',
        'NOTE',
        'STATUS_CHANGE',
        'FILE_UPLOAD',
        'CONTRACT_SIGNED',
        'OTHER',
      ],
    };
  }

  private humanizeAction(action: string) {
    const map: Record<string, string> = {
      'auth.tenant.login': 'Signed in',
      'auth.login': 'Signed in',
      'auth.refresh': 'Session refreshed',
      'session.create': 'Session created',
      'branding.kit.create': 'Brand kit created',
      'branding.kit.update': 'Brand kit updated',
      'website.workspace.create': 'Website workspace created',
      'website.workspace.update': 'Website workspace updated',
    };
    if (map[action]) return map[action];
    return action
      .replace(/^auth\./, '')
      .replaceAll('.', ' · ')
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  async timeline(
    user: AuthenticatedUser,
    opts: {
      clientId?: string;
      sources?: string;
      limit?: number;
      from?: string;
      to?: string;
      /** Include noisy auth/session audit events */
      includeNoise?: string | boolean;
    } = {},
  ) {
    const tenantId = tenantIdOf(user);
    const limit = Math.min(Math.max(opts.limit ?? 40, 1), 100);
    const includeNoise =
      opts.includeNoise === true || opts.includeNoise === 'true' || opts.includeNoise === '1';
    const requested = opts.sources
      ? (opts.sources.split(',').map((s) => s.trim()) as TimelineSource[])
      : (['crm', 'approval', 'ticket'] as TimelineSource[]);
    const clientUser = isExternalClient(user);
    const sources = requested.filter((s) => {
      if (!['crm', 'approval', 'ticket', 'audit'].includes(s)) return false;
      if (clientUser && s === 'audit') return false;
      return true;
    });

    const from = opts.from ? new Date(opts.from) : undefined;
    const to = opts.to ? new Date(opts.to) : undefined;
    const timeFilter = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: to } : {}),
    };
    const hasTime = Boolean(from || to);

    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      let scopedClientId = opts.clientId;
      if (clientUser) {
        scopedClientId = (await resolveExternalClientId(tx, user, tenantId)) ?? '__none__';
      }

      const perSource = Math.max(Math.ceil(limit / Math.max(sources.length, 1)), 10);
      const items: TimelineItem[] = [];

      if (sources.includes('crm')) {
        const rows = await tx.crmActivity.findMany({
          where: {
            tenantId,
            deletedAt: null,
            ...(scopedClientId ? { clientId: scopedClientId } : {}),
            ...(hasTime ? { occurredAt: timeFilter } : {}),
          },
          include: {
            client: { select: { id: true, name: true } },
            createdBy: { select: { id: true, firstName: true, lastName: true } },
          },
          orderBy: { occurredAt: 'desc' },
          take: perSource,
        });
        for (const r of rows) {
          items.push({
            id: `crm:${r.id}`,
            source: 'crm',
            type: r.type,
            title: r.title,
            body: r.body,
            href: `/app/clients/${r.clientId}`,
            occurredAt: r.occurredAt.toISOString(),
            client: r.client,
            actor: r.createdBy,
          });
        }
      }

      if (sources.includes('approval')) {
        const rows = await tx.approvalEvent.findMany({
          where: {
            tenantId,
            ...(hasTime ? { createdAt: timeFilter } : {}),
            ...(scopedClientId
              ? {
                  OR: [
                    { deliverable: { project: { clientId: scopedClientId } } },
                    { socialPost: { project: { clientId: scopedClientId } } },
                  ],
                }
              : {}),
          },
          include: {
            actor: { select: { id: true, firstName: true, lastName: true } },
            deliverable: {
              select: {
                id: true,
                name: true,
                project: { select: { client: { select: { id: true, name: true } } } },
              },
            },
            socialPost: {
              select: {
                id: true,
                title: true,
                project: { select: { client: { select: { id: true, name: true } } } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: perSource,
        });
        for (const r of rows) {
          const target = r.deliverable?.name ?? r.socialPost?.title ?? 'Item';
          const client = r.deliverable?.project?.client ?? r.socialPost?.project?.client ?? null;
          items.push({
            id: `approval:${r.id}`,
            source: 'approval',
            type: r.decision,
            title: `${r.decision.replaceAll('_', ' ')} · ${target}`,
            body: r.note,
            href: r.deliverableId
              ? clientUser
                ? `/app/progress?deliverableId=${r.deliverableId}`
                : `/app/approvals`
              : `/app/approvals`,
            occurredAt: r.createdAt.toISOString(),
            client,
            actor: r.actor,
          });
        }
      }

      if (sources.includes('ticket')) {
        const rows = await tx.ticketEvent.findMany({
          where: {
            tenantId,
            ...(hasTime ? { createdAt: timeFilter } : {}),
            ...(scopedClientId ? { ticket: { clientId: scopedClientId } } : {}),
          },
          include: {
            actor: { select: { id: true, firstName: true, lastName: true } },
            ticket: {
              select: {
                id: true,
                subject: true,
                client: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: perSource,
        });
        for (const r of rows) {
          items.push({
            id: `ticket:${r.id}`,
            source: 'ticket',
            type: r.action,
            title: `${r.action.replaceAll('_', ' ')} · ${r.ticket.subject}`,
            body: r.note ?? (r.toStatus ? `${r.fromStatus ?? '—'} → ${r.toStatus}` : null),
            href: `/app/support?ticketId=${r.ticket.id}`,
            occurredAt: r.createdAt.toISOString(),
            client: r.ticket.client,
            actor: r.actor,
          });
        }
      }

      if (sources.includes('audit') && !clientUser) {
        const noiseActions = ['auth.login', 'auth.tenant.login', 'auth.refresh', 'session.create'];
        const rows = await tx.auditLog.findMany({
          where: {
            tenantId,
            ...(hasTime ? { createdAt: timeFilter } : {}),
            ...(includeNoise
              ? {}
              : {
                  action: { notIn: noiseActions },
                  NOT: [{ action: { startsWith: 'auth.' } }],
                }),
          },
          include: {
            actorUser: { select: { id: true, firstName: true, lastName: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: perSource,
        });
        for (const r of rows) {
          items.push({
            id: `audit:${r.id}`,
            source: 'audit',
            type: r.action,
            title: this.humanizeAction(r.action),
            body: r.resource
              ? `${r.resource.replaceAll('_', ' ')}${r.resourceId ? ` · ${r.resourceId.slice(0, 8)}` : ''}`
              : null,
            href: null,
            occurredAt: r.createdAt.toISOString(),
            client: null,
            actor: r.actorUser,
          });
        }
      }

      items.sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());

      const sliced = items.slice(0, limit);
      const bySource = {
        crm: sliced.filter((i) => i.source === 'crm').length,
        approval: sliced.filter((i) => i.source === 'approval').length,
        ticket: sliced.filter((i) => i.source === 'ticket').length,
        audit: sliced.filter((i) => i.source === 'audit').length,
      };

      const payload = {
        total: sliced.length,
        bySource,
        items: sliced,
      };
      return sanitizeForClient(user, payload);
    });
  }

  async summary(
    user: AuthenticatedUser,
    opts: { clientId?: string; sources?: string; includeNoise?: string | boolean } = {},
  ) {
    const feed = await this.timeline(user, { ...opts, limit: 100 });
    const last24h = Date.now() - 1000 * 60 * 60 * 24;
    const recent = feed.items.filter((i) => new Date(i.occurredAt).getTime() >= last24h).length;
    return {
      totalShown: feed.total,
      last24h: recent,
      bySource: feed.bySource,
    };
  }
}
