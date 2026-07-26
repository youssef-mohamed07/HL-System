import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { AuthenticatedUser } from '@hl/auth';
import { ErrorCodes } from '@hl/shared';
import { MinioService } from '../../../infrastructure/minio/minio.service';
import { StorageRepository } from '../infrastructure/storage.repository';

@Injectable()
export class StorageService {
  constructor(
    private readonly minio: MinioService,
    private readonly repo: StorageRepository,
  ) {}

  async createUploadUrl(
    user: AuthenticatedUser,
    input: { fileName: string; mimeType: string; sizeBytes: number },
  ) {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.TENANT_REQUIRED,
        message: 'Tenant context required',
      });
    }

    const objectKey = `${user.tenantId}/${randomUUID()}-${input.fileName}`;
    const uploadUrl = await this.minio.presignedPutUrl(objectKey);
    const file = await this.repo.createFile({
      tenantId: user.tenantId,
      bucket: this.minio.getBucket(),
      objectKey,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: BigInt(input.sizeBytes),
      uploadedById: user.id,
    });

    return {
      fileId: file.id,
      uploadUrl,
      objectKey,
      bucket: this.minio.getBucket(),
      publicUrl: this.minio.publicObjectUrl(objectKey),
    };
  }

  async uploadDirect(
    user: AuthenticatedUser,
    input: { fileName: string; mimeType: string; buffer: Buffer },
  ) {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.TENANT_REQUIRED,
        message: 'Tenant context required',
      });
    }

    const safeName = input.fileName.replace(/[^\w.\- ()\[\]]+/g, '_');
    const objectKey = `${user.tenantId}/${randomUUID()}-${safeName}`;
    await this.minio.putObject(objectKey, input.buffer, input.mimeType);
    const file = await this.repo.createFile({
      tenantId: user.tenantId,
      bucket: this.minio.getBucket(),
      objectKey,
      fileName: safeName,
      mimeType: input.mimeType,
      sizeBytes: BigInt(input.buffer.length),
      uploadedById: user.id,
    });

    return {
      fileId: file.id,
      objectKey,
      bucket: this.minio.getBucket(),
      publicUrl: this.minio.publicObjectUrl(objectKey),
      fileName: safeName,
      mimeType: input.mimeType,
      sizeBytes: input.buffer.length,
    };
  }

  async createDownloadUrl(user: AuthenticatedUser, fileId: string) {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: ErrorCodes.TENANT_REQUIRED,
        message: 'Tenant context required',
      });
    }
    const file = await this.repo.findById(user.tenantId, fileId);
    if (!file) {
      throw new NotFoundException({
        code: ErrorCodes.NOT_FOUND,
        message: 'File not found',
      });
    }
    const downloadUrl = await this.minio.presignedGetUrl(file.objectKey);
    return { fileId: file.id, downloadUrl, fileName: file.fileName };
  }
}
