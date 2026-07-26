import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';

const BRAND_FOLDER_KEYS = ['BRAND_ASSETS', 'IDENTITY', 'PACKAGING', 'PRINT'] as const;

const DEFAULT_CHECKLIST = [
  { id: 'logo-primary', label: 'Primary logo locked', category: 'assets', done: false },
  {
    id: 'logo-clearspace',
    label: 'Clear space rules documented',
    category: 'guidelines',
    done: false,
  },
  { id: 'color-palette', label: 'Core color palette defined', category: 'colors', done: false },
  { id: 'type-pair', label: 'Type pairing approved', category: 'typography', done: false },
  { id: 'packaging-spec', label: 'Packaging dieline reviewed', category: 'packaging', done: false },
  { id: 'print-proof', label: 'Print proof checklist complete', category: 'print', done: false },
  { id: 'client-signoff', label: 'Client brand kit sign-off', category: 'approval', done: false },
];

@Injectable()
export class BrandingService {
  constructor(private readonly tenantContext: TenantContextService) {}

  meta() {
    return {
      statuses: ['DRAFT', 'IN_REVIEW', 'APPROVED', 'ARCHIVED'],
      assetFolders: BRAND_FOLDER_KEYS.map((key) => ({
        key,
        label:
          key === 'BRAND_ASSETS'
            ? 'Brand Assets'
            : key === 'IDENTITY'
              ? 'Identity'
              : key === 'PACKAGING'
                ? 'Packaging'
                : 'Print Files',
      })),
      sections: [
        'assets',
        'packaging',
        'print',
        'guidelines',
        'colors',
        'typography',
        'approval',
        'annotations',
        'checklist',
      ],
      defaultChecklist: DEFAULT_CHECKLIST,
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

  private serialize(kit: any) {
    const checklist = Array.isArray(kit.checklist) ? kit.checklist : [];
    const done = checklist.filter((c: any) => c?.done).length;
    return {
      id: kit.id,
      clientId: kit.clientId,
      name: kit.name,
      status: kit.status,
      colors: kit.colors ?? [],
      typography: kit.typography ?? [],
      guidelines: kit.guidelines ?? {},
      checklist,
      checklistProgress: {
        done,
        total: checklist.length,
      },
      notes: kit.notes ?? null,
      createdAt: kit.createdAt ? new Date(kit.createdAt).toISOString() : null,
      updatedAt: kit.updatedAt ? new Date(kit.updatedAt).toISOString() : null,
      client: kit.client ? { id: kit.client.id, name: kit.client.name } : null,
      createdBy: kit.createdBy
        ? {
            id: kit.createdBy.id,
            firstName: kit.createdBy.firstName,
            lastName: kit.createdBy.lastName,
          }
        : null,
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
      const [total, byStatus, assetCount] = await Promise.all([
        (tx as any).clientBrandKit.count({ where }),
        (tx as any).clientBrandKit.groupBy({
          by: ['status'],
          where,
          _count: { _all: true },
        }),
        tx.crmClientFile.count({
          where: {
            tenantId,
            deletedAt: null,
            ...(resolved ? { clientId: resolved } : {}),
            folder: { key: { in: [...BRAND_FOLDER_KEYS] as any } },
          },
        }),
      ]);
      return sanitizeForClient(user, {
        total,
        assets: assetCount,
        byStatus: Object.fromEntries(byStatus.map((r: any) => [r.status, r._count._all])),
      });
    });
  }

  async listKits(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, clientId);
      const items = await (tx as any).clientBrandKit.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(resolved ? { clientId: resolved } : {}),
        },
        include: {
          client: { select: { id: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { updatedAt: 'desc' },
      });
      return sanitizeForClient(user, { items: items.map((k: any) => this.serialize(k)) });
    });
  }

  async getKit(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const kit = await (tx as any).clientBrandKit.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: {
          client: { select: { id: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });
      if (!kit) throw new NotFoundException('Brand kit not found');
      if (isExternalClient(user)) {
        const resolved = await resolveExternalClientId(tx, user, tenantId);
        if (!resolved || kit.clientId !== resolved) {
          throw new ForbiddenException('Cannot access this brand kit');
        }
      }
      return sanitizeForClient(user, this.serialize(kit));
    });
  }

  async upsertKit(
    user: AuthenticatedUser,
    dto: {
      clientId?: string;
      name?: string;
      colors?: unknown;
      typography?: unknown;
      guidelines?: unknown;
      checklist?: unknown;
      notes?: string;
      status?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const uid = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, dto.clientId);
      if (!resolved) throw new ForbiddenException('clientId is required');

      const name = (dto.name ?? 'Primary brand kit').trim();
      const existing = await (tx as any).clientBrandKit.findFirst({
        where: { tenantId, clientId: resolved, name, deletedAt: null },
      });

      const data = {
        colors: (dto.colors ?? existing?.colors ?? []) as PrismaJson,
        typography: (dto.typography ?? existing?.typography ?? []) as PrismaJson,
        guidelines: (dto.guidelines ?? existing?.guidelines ?? {}) as PrismaJson,
        checklist: (dto.checklist ?? existing?.checklist ?? DEFAULT_CHECKLIST) as PrismaJson,
        notes: dto.notes ?? existing?.notes ?? null,
        status: (dto.status as never) ?? existing?.status ?? 'DRAFT',
        updatedById: uid,
      };

      const kit = existing
        ? await (tx as any).clientBrandKit.update({
            where: { id: existing.id },
            data,
            include: {
              client: { select: { id: true, name: true } },
              createdBy: { select: { id: true, firstName: true, lastName: true } },
            },
          })
        : await (tx as any).clientBrandKit.create({
            data: {
              tenantId,
              clientId: resolved,
              name,
              ...data,
              createdById: uid,
            },
            include: {
              client: { select: { id: true, name: true } },
              createdBy: { select: { id: true, firstName: true, lastName: true } },
            },
          });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorType: 'TENANT_USER',
          actorUserId: uid,
          action: existing ? 'branding.kit.update' : 'branding.kit.create',
          resource: 'client_brand_kit',
          resourceId: kit.id,
          metadata: { clientId: resolved, name },
        },
      });

      return sanitizeForClient(user, this.serialize(kit));
    });
  }

  async patchKit(
    user: AuthenticatedUser,
    id: string,
    dto: {
      name?: string;
      colors?: unknown;
      typography?: unknown;
      guidelines?: unknown;
      checklist?: unknown;
      notes?: string;
      status?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const uid = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const kit = await (tx as any).clientBrandKit.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!kit) throw new NotFoundException('Brand kit not found');
      if (isExternalClient(user)) {
        const resolved = await resolveExternalClientId(tx, user, tenantId);
        if (!resolved || kit.clientId !== resolved) {
          throw new ForbiddenException('Cannot access this brand kit');
        }
      }

      const updated = await (tx as any).clientBrandKit.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name.trim() } : {}),
          ...(dto.colors !== undefined ? { colors: dto.colors as PrismaJson } : {}),
          ...(dto.typography !== undefined ? { typography: dto.typography as PrismaJson } : {}),
          ...(dto.guidelines !== undefined ? { guidelines: dto.guidelines as PrismaJson } : {}),
          ...(dto.checklist !== undefined ? { checklist: dto.checklist as PrismaJson } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(dto.status ? { status: dto.status as never } : {}),
          updatedById: uid,
        },
        include: {
          client: { select: { id: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorType: 'TENANT_USER',
          actorUserId: uid,
          action: 'branding.kit.update',
          resource: 'client_brand_kit',
          resourceId: id,
          metadata: { fields: Object.keys(dto) },
        },
      });

      return sanitizeForClient(user, this.serialize(updated));
    });
  }

  async toggleChecklist(user: AuthenticatedUser, id: string, itemId: string, done?: boolean) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const kit = await (tx as any).clientBrandKit.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!kit) throw new NotFoundException('Brand kit not found');
      if (isExternalClient(user)) {
        const resolved = await resolveExternalClientId(tx, user, tenantId);
        if (!resolved || kit.clientId !== resolved) {
          throw new ForbiddenException('Cannot access this brand kit');
        }
      }
      const checklist = Array.isArray(kit.checklist) ? [...(kit.checklist as any[])] : [];
      const next = checklist.map((item) => {
        if (item?.id !== itemId) return item;
        return { ...item, done: typeof done === 'boolean' ? done : !item.done };
      });
      const updated = await (tx as any).clientBrandKit.update({
        where: { id },
        data: { checklist: next, updatedById: userIdOf(user) },
        include: {
          client: { select: { id: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });
      return sanitizeForClient(user, this.serialize(updated));
    });
  }

  async submitReview(user: AuthenticatedUser, id: string) {
    return this.patchKit(user, id, { status: 'IN_REVIEW' });
  }

  async assets(user: AuthenticatedUser, clientId?: string, folderKey?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, clientId);
      const keys = folderKey
        ? BRAND_FOLDER_KEYS.includes(folderKey as never)
          ? [folderKey]
          : []
        : [...BRAND_FOLDER_KEYS];
      if (!keys.length) return sanitizeForClient(user, { items: [] });

      const items = await tx.crmClientFile.findMany({
        where: {
          tenantId,
          deletedAt: null,
          parentFileId: null,
          ...(resolved ? { clientId: resolved } : {}),
          folder: { key: { in: keys as any } },
        },
        include: {
          folder: { select: { id: true, key: true, name: true } },
          client: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 100,
      });

      return sanitizeForClient(user, {
        items: items.map((f: any) => ({
          id: f.id,
          fileName: f.fileName,
          mimeType: f.mimeType,
          sizeBytes: Number(f.sizeBytes ?? 0),
          version: f.version,
          folder: f.folder,
          client: f.client,
          href: `/app/files?clientId=${f.clientId}${f.folderId ? `&folderId=${f.folderId}` : ''}`,
        })),
      });
    });
  }

  async approvals(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, clientId);
      const items = await (tx as any).deliverable.findMany({
        where: {
          tenantId,
          deletedAt: null,
          approvalStage: {
            in: ['INTERNAL_REVIEW', 'CREATIVE_DIRECTOR_REVIEW', 'MANAGER_REVIEW', 'CLIENT_REVIEW'],
          },
          OR: [
            { name: { contains: 'brand', mode: 'insensitive' } },
            { name: { contains: 'logo', mode: 'insensitive' } },
            { name: { contains: 'identity', mode: 'insensitive' } },
            { name: { contains: 'packaging', mode: 'insensitive' } },
          ],
          ...(resolved ? { project: { clientId: resolved } } : {}),
        },
        include: {
          project: {
            select: {
              id: true,
              name: true,
              clientId: true,
              client: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
        take: 40,
      });
      return sanitizeForClient(user, {
        items: (items as any[]).map((d) => ({
          id: d.id,
          title: d.name,
          status: d.status,
          approvalStage: d.approvalStage,
          project: d.project,
          href: `/app/approvals`,
        })),
      });
    });
  }

  async annotations(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, clientId);
      const items = await (tx as any).annotation.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(resolved ? { deliverable: { project: { clientId: resolved } } } : {}),
        },
        include: {
          deliverable: {
            select: {
              id: true,
              name: true,
              project: { select: { id: true, name: true, clientId: true } },
            },
          },
          author: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      });
      return sanitizeForClient(user, {
        items: (items as any[]).map((a) => ({
          id: a.id,
          kind: a.kind,
          body: a.body,
          createdAt: a.createdAt ? new Date(a.createdAt).toISOString() : null,
          deliverable: a.deliverable
            ? { id: a.deliverable.id, title: a.deliverable.name, project: a.deliverable.project }
            : null,
          author: a.author,
        })),
      });
    });
  }
}

type PrismaJson = any;
