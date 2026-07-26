import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DEFAULT_CLIENT_FOLDERS } from '@hl/shared';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { MinioService } from '../../../infrastructure/minio/minio.service';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';

@Injectable()
export class FilesService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly minio: MinioService,
  ) {}

  meta() {
    return {
      folders: DEFAULT_CLIENT_FOLDERS.map((f) => ({ key: f.key, name: f.name })),
      share: { status: 'stub', note: 'Public share links coming soon' },
    };
  }

  private async resolveClientId(
    tx: any,
    user: AuthenticatedUser,
    tenantId: string,
    clientId?: string,
  ): Promise<string> {
    if (isExternalClient(user)) {
      const resolved = await resolveExternalClientId(tx, user, tenantId);
      if (!resolved) throw new ForbiddenException('Unable to resolve client');
      if (clientId && clientId !== resolved) {
        throw new ForbiddenException('Cannot access another client');
      }
      return resolved;
    }
    if (!clientId) throw new ForbiddenException('clientId is required');
    return clientId;
  }

  private serialize(file: any) {
    return {
      id: file.id,
      clientId: file.clientId,
      folderId: file.folderId,
      fileName: file.fileName,
      mimeType: file.mimeType,
      sizeBytes: Number(file.sizeBytes ?? 0),
      objectKey: file.objectKey,
      version: file.version,
      parentFileId: file.parentFileId,
      createdAt: file.createdAt ? new Date(file.createdAt).toISOString() : null,
      updatedAt: file.updatedAt ? new Date(file.updatedAt).toISOString() : null,
      folder: file.folder
        ? { id: file.folder.id, key: file.folder.key, name: file.folder.name }
        : null,
      client: file.client ? { id: file.client.id, name: file.client.name } : null,
      createdBy: file.createdBy,
      versions: (file.versions ?? []).map((v: any) => ({
        id: v.id,
        version: v.version,
        fileName: v.fileName,
        sizeBytes: Number(v.sizeBytes ?? 0),
        createdAt: v.createdAt ? new Date(v.createdAt).toISOString() : null,
      })),
    };
  }

  private async ensureFolders(tx: any, tenantId: string, clientId: string) {
    for (const f of DEFAULT_CLIENT_FOLDERS) {
      await tx.crmClientFolder.upsert({
        where: {
          tenantId_clientId_key: { tenantId, clientId, key: f.key as never },
        },
        create: {
          tenantId,
          clientId,
          key: f.key as never,
          name: f.name,
        },
        update: {},
      });
    }
    return tx.crmClientFolder.findMany({
      where: { tenantId, clientId, deletedAt: null },
      orderBy: { name: 'asc' },
      include: { _count: { select: { files: { where: { deletedAt: null } } } } },
    });
  }

  async summary(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scoped = isExternalClient(user)
        ? await resolveExternalClientId(tx, user, tenantId)
        : null;

      const where = {
        tenantId,
        deletedAt: null,
        ...(scoped ? { clientId: scoped } : {}),
      };

      const [totalFiles, totalBytesAgg, clients] = await Promise.all([
        tx.crmClientFile.count({ where }),
        tx.crmClientFile.aggregate({ where, _sum: { sizeBytes: true } }),
        isExternalClient(user)
          ? scoped
            ? tx.crmClient.findMany({
                where: { id: scoped, tenantId, deletedAt: null },
                select: {
                  id: true,
                  name: true,
                  _count: { select: { files: { where: { deletedAt: null } } } },
                },
                take: 1,
              })
            : []
          : tx.crmClient.findMany({
              where: { tenantId, deletedAt: null },
              select: {
                id: true,
                name: true,
                _count: { select: { files: { where: { deletedAt: null } } } },
              },
              orderBy: { name: 'asc' },
              take: 50,
            }),
      ]);

      const payload = {
        totalFiles,
        totalBytes: Number(totalBytesAgg._sum.sizeBytes ?? 0),
        clients: clients
          .map((c: any) => ({
            id: c.id,
            name: c.name,
            fileCount: c._count?.files ?? 0,
          }))
          .sort((a: { fileCount: number }, b: { fileCount: number }) => b.fileCount - a.fileCount),
      };
      return sanitizeForClient(user, payload);
    });
  }

  async listFolders(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const resolved = await this.resolveClientId(tx, user, tenantId, clientId);
      const folders = await this.ensureFolders(tx, tenantId, resolved);
      return folders.map((f: any) => ({
        id: f.id,
        key: f.key,
        name: f.name,
        fileCount: f._count?.files ?? 0,
      }));
    });
  }

  async listFiles(
    user: AuthenticatedUser,
    opts: { clientId?: string; folderId?: string; search?: string; limit?: number } = {},
  ) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      let clientId = opts.clientId;
      if (isExternalClient(user) || !clientId) {
        if (isExternalClient(user)) {
          clientId = await this.resolveClientId(tx, user, tenantId, opts.clientId);
        }
      }

      const rows = await tx.crmClientFile.findMany({
        where: {
          tenantId,
          deletedAt: null,
          parentFileId: null,
          ...(clientId ? { clientId } : {}),
          ...(opts.folderId ? { folderId: opts.folderId } : {}),
          ...(opts.search ? { fileName: { contains: opts.search, mode: 'insensitive' } } : {}),
        },
        include: {
          folder: true,
          client: { select: { id: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          versions: {
            where: { deletedAt: null },
            orderBy: { version: 'desc' },
            take: 10,
          },
        },
        orderBy: { updatedAt: 'desc' },
        take: Math.min(opts.limit ?? 100, 200),
      });

      return sanitizeForClient(
        user,
        rows.map((r: any) => this.serialize(r)),
      );
    });
  }

  async get(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const file = await tx.crmClientFile.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: {
          folder: true,
          client: { select: { id: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          versions: {
            where: { deletedAt: null },
            orderBy: { version: 'desc' },
          },
        },
      });
      if (!file) throw new NotFoundException('File not found');
      if (isExternalClient(user)) {
        const clientId = await resolveExternalClientId(tx, user, tenantId);
        if (file.clientId !== clientId) throw new ForbiddenException();
      }
      return sanitizeForClient(user, this.serialize(file));
    });
  }

  async register(
    user: AuthenticatedUser,
    dto: {
      clientId?: string;
      folderId?: string;
      fileName: string;
      mimeType: string;
      sizeBytes?: number;
      objectKey: string;
      parentFileId?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const clientId = await this.resolveClientId(tx, user, tenantId, dto.clientId);
      await this.ensureFolders(tx, tenantId, clientId);

      let version = 1;
      if (dto.parentFileId) {
        const parent = await tx.crmClientFile.findFirst({
          where: { id: dto.parentFileId, tenantId, clientId, deletedAt: null },
        });
        if (!parent) throw new NotFoundException('Parent file not found');
        version = parent.version + 1;
      }

      const file = await tx.crmClientFile.create({
        data: {
          tenantId,
          clientId,
          folderId: dto.folderId,
          fileName: dto.fileName,
          mimeType: dto.mimeType,
          sizeBytes: BigInt(dto.sizeBytes ?? 0),
          objectKey: dto.objectKey,
          version,
          parentFileId: dto.parentFileId,
          createdById: userId,
          updatedById: userId,
        },
        include: {
          folder: true,
          client: { select: { id: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });
      return this.serialize(file);
    });
  }

  async upload(
    user: AuthenticatedUser,
    input: {
      clientId?: string;
      folderId?: string;
      parentFileId?: string;
      fileName: string;
      mimeType: string;
      buffer: Buffer;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const safeName = input.fileName.replace(/[^\w.\- ()\[\]]+/g, '_');
    const objectKey = `${tenantId}/clients/${randomUUID()}-${safeName}`;
    await this.minio.putObject(objectKey, input.buffer, input.mimeType);

    return this.register(user, {
      clientId: input.clientId,
      folderId: input.folderId,
      parentFileId: input.parentFileId,
      fileName: safeName,
      mimeType: input.mimeType,
      sizeBytes: input.buffer.length,
      objectKey,
    });
  }

  async downloadUrl(user: AuthenticatedUser, id: string) {
    const file = await this.get(user, id);
    const downloadUrl = await this.minio.presignedGetUrl(file.objectKey);
    return {
      fileId: file.id,
      fileName: file.fileName,
      mimeType: file.mimeType,
      downloadUrl,
      publicUrl: this.minio.publicObjectUrl(file.objectKey),
      expiresInSeconds: 900,
    };
  }

  async shareStub(user: AuthenticatedUser, id: string) {
    const file = await this.get(user, id);
    return {
      status: 'stub',
      fileId: file.id,
      fileName: file.fileName,
      message: 'Share links are not enabled yet. Use download URL for temporary access.',
      suggestedPath: `/app/files?file=${file.id}`,
    };
  }

  async remove(user: AuthenticatedUser, id: string) {
    if (isExternalClient(user)) {
      // Clients can delete only their own uploads in a later hardening pass; for now allow soft-delete of own client files.
    }
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const file = await tx.crmClientFile.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!file) throw new NotFoundException('File not found');
      if (isExternalClient(user)) {
        const clientId = await resolveExternalClientId(tx, user, tenantId);
        if (file.clientId !== clientId) throw new ForbiddenException();
      }
      await tx.crmClientFile.update({
        where: { id },
        data: { deletedAt: new Date(), updatedById: user.id },
      });
      return { deleted: true, id };
    });
  }
}
