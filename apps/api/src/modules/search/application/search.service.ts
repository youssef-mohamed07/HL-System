import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { tenantIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';

export type SearchEntityType =
  | 'client'
  | 'project'
  | 'task'
  | 'brief'
  | 'deliverable'
  | 'ticket'
  | 'invoice'
  | 'file'
  | 'content'
  | 'user';

export type SearchHit = {
  type: SearchEntityType;
  id: string;
  title: string;
  subtitle?: string | null;
  href: string;
  status?: string | null;
};

const ALL_TYPES: SearchEntityType[] = [
  'client',
  'project',
  'task',
  'brief',
  'deliverable',
  'ticket',
  'invoice',
  'file',
  'content',
  'user',
];

@Injectable()
export class SearchService {
  constructor(private readonly tenantContext: TenantContextService) {}

  meta(user: AuthenticatedUser) {
    const client = isExternalClient(user);
    return {
      types: ALL_TYPES.filter((t) => {
        if (client && (t === 'client' || t === 'user')) return false;
        return true;
      }).map((key) => ({ key, label: this.labelFor(key) })),
      minQueryLength: 2,
      defaultLimit: 8,
    };
  }

  private labelFor(type: SearchEntityType) {
    const map: Record<SearchEntityType, string> = {
      client: 'Clients',
      project: 'Projects',
      task: 'Tasks',
      brief: 'Briefs',
      deliverable: 'Deliverables',
      ticket: 'Tickets',
      invoice: 'Invoices',
      file: 'Files',
      content: 'Content',
      user: 'People',
    };
    return map[type];
  }

  async search(
    user: AuthenticatedUser,
    opts: { q: string; types?: string; limit?: number } = { q: '' },
  ) {
    const q = opts.q?.trim() ?? '';
    const limit = Math.min(Math.max(opts.limit ?? 8, 1), 20);
    if (q.length < 2) {
      return { q, total: 0, groups: [], items: [] as SearchHit[] };
    }

    const tenantId = tenantIdOf(user);
    const requested = opts.types
      ? (opts.types
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean) as SearchEntityType[])
      : ALL_TYPES;
    const clientUser = isExternalClient(user);

    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scopedClientId = clientUser ? await resolveExternalClientId(tx, user, tenantId) : null;
      const clientFilter = scopedClientId ? { clientId: scopedClientId } : {};
      const projectClientFilter = scopedClientId ? { project: { clientId: scopedClientId } } : {};

      const types = requested.filter((t) => {
        if (!ALL_TYPES.includes(t)) return false;
        if (clientUser && (t === 'client' || t === 'user')) return false;
        return true;
      });

      const hits: SearchHit[] = [];

      const run = async (type: SearchEntityType, fn: () => Promise<SearchHit[]>) => {
        if (!types.includes(type)) return;
        try {
          hits.push(...(await fn()));
        } catch {
          // Ignore entity errors so one broken query doesn't fail the whole search.
        }
      };

      await Promise.all([
        run('client', async () => {
          if (clientUser) return [];
          const rows = await tx.crmClient.findMany({
            where: {
              tenantId,
              deletedAt: null,
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { companyName: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: { id: true, name: true, companyName: true, status: true },
          });
          return rows.map((r) => ({
            type: 'client' as const,
            id: r.id,
            title: r.name,
            subtitle: r.companyName,
            href: `/app/clients/${r.id}`,
            status: r.status,
          }));
        }),
        run('project', async () => {
          const rows = await tx.project.findMany({
            where: {
              tenantId,
              deletedAt: null,
              ...clientFilter,
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              name: true,
              status: true,
              client: { select: { name: true } },
            },
          });
          return rows.map((r) => ({
            type: 'project' as const,
            id: r.id,
            title: r.name,
            subtitle: r.client?.name,
            href: `/app/projects/${r.id}`,
            status: r.status,
          }));
        }),
        run('task', async () => {
          const rows = await tx.task.findMany({
            where: {
              tenantId,
              deletedAt: null,
              ...projectClientFilter,
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              name: true,
              status: true,
              project: { select: { id: true, name: true } },
            },
          });
          return rows.map((r) => ({
            type: 'task' as const,
            id: r.id,
            title: r.name,
            subtitle: r.project?.name,
            href: `/app/tasks?taskId=${r.id}`,
            status: r.status,
          }));
        }),
        run('brief', async () => {
          const rows = await tx.brief.findMany({
            where: {
              tenantId,
              deletedAt: null,
              ...clientFilter,
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { serviceKey: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              title: true,
              status: true,
              serviceKey: true,
              client: { select: { name: true } },
            },
          });
          return rows.map((r) => ({
            type: 'brief' as const,
            id: r.id,
            title: r.title,
            subtitle: r.client?.name ?? r.serviceKey,
            href: `/app/briefs?briefId=${r.id}`,
            status: r.status,
          }));
        }),
        run('deliverable', async () => {
          const rows = await tx.deliverable.findMany({
            where: {
              tenantId,
              deletedAt: null,
              ...projectClientFilter,
              OR: [{ name: { contains: q, mode: 'insensitive' } }],
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              name: true,
              status: true,
              project: { select: { id: true, name: true } },
            },
          });
          return rows.map((r) => ({
            type: 'deliverable' as const,
            id: r.id,
            title: r.name,
            subtitle: r.project?.name,
            href: clientUser
              ? `/app/progress?deliverableId=${r.id}`
              : `/app/deliverables?deliverableId=${r.id}`,
            status: r.status,
          }));
        }),
        run('ticket', async () => {
          const rows = await tx.supportTicket.findMany({
            where: {
              tenantId,
              deletedAt: null,
              ...clientFilter,
              OR: [
                { subject: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              subject: true,
              status: true,
              category: true,
              client: { select: { name: true } },
            },
          });
          return rows.map((r) => ({
            type: 'ticket' as const,
            id: r.id,
            title: r.subject,
            subtitle: `${r.category}${r.client?.name ? ` · ${r.client.name}` : ''}`,
            href: `/app/support?ticketId=${r.id}`,
            status: r.status,
          }));
        }),
        run('invoice', async () => {
          const rows = await tx.invoice.findMany({
            where: {
              tenantId,
              deletedAt: null,
              ...clientFilter,
              OR: [
                { number: { contains: q, mode: 'insensitive' } },
                { notes: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              number: true,
              status: true,
              amount: true,
              currency: true,
              client: { select: { name: true } },
            },
          });
          return rows.map((r) => ({
            type: 'invoice' as const,
            id: r.id,
            title: r.number,
            subtitle: `${r.client?.name ?? '—'} · ${Number(r.amount)} ${r.currency}`,
            href: `/app/finance`,
            status: r.status,
          }));
        }),
        run('file', async () => {
          const rows = await tx.crmClientFile.findMany({
            where: {
              tenantId,
              deletedAt: null,
              parentFileId: null,
              ...clientFilter,
              fileName: { contains: q, mode: 'insensitive' },
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              fileName: true,
              mimeType: true,
              folder: { select: { name: true } },
              client: { select: { name: true } },
            },
          });
          return rows.map((r) => ({
            type: 'file' as const,
            id: r.id,
            title: r.fileName,
            subtitle: [r.folder?.name, r.client?.name].filter(Boolean).join(' · '),
            href: `/app/files?file=${r.id}`,
            status: r.mimeType,
          }));
        }),
        run('content', async () => {
          const rows = await tx.socialPost.findMany({
            where: {
              tenantId,
              deletedAt: null,
              ...projectClientFilter,
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { caption: { contains: q, mode: 'insensitive' } },
                { campaign: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              title: true,
              status: true,
              platform: true,
              campaign: true,
            },
          });
          return rows.map((r) => ({
            type: 'content' as const,
            id: r.id,
            title: r.title,
            subtitle: [r.platform, r.campaign].filter(Boolean).join(' · '),
            href: `/app/content-calendar?postId=${r.id}`,
            status: r.status,
          }));
        }),
        run('user', async () => {
          if (clientUser) return [];
          const rows = await tx.user.findMany({
            where: {
              tenantId,
              isActive: true,
              OR: [
                { firstName: { contains: q, mode: 'insensitive' } },
                { lastName: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: limit,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          });
          return rows.map((r) => ({
            type: 'user' as const,
            id: r.id,
            title: `${r.firstName} ${r.lastName}`.trim(),
            subtitle: r.email,
            href: `/app/settings/organization`,
            status: null,
          }));
        }),
      ]);

      // Stable group order
      const order = new Map(ALL_TYPES.map((t, i) => [t, i]));
      hits.sort((a, b) => (order.get(a.type) ?? 99) - (order.get(b.type) ?? 99));

      const groups = ALL_TYPES.filter((t) => hits.some((h) => h.type === t)).map((type) => ({
        type,
        label: this.labelFor(type),
        count: hits.filter((h) => h.type === type).length,
      }));

      const payload = {
        q,
        total: hits.length,
        groups,
        items: hits.slice(0, limit * Math.max(types.length, 1)),
      };
      return sanitizeForClient(user, payload);
    });
  }
}
