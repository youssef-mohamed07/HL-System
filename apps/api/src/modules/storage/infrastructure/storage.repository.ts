import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

@Injectable()
export class StorageRepository {
  constructor(private readonly tenantContext: TenantContextService) {}

  createFile(input: {
    tenantId: string;
    bucket: string;
    objectKey: string;
    fileName: string;
    mimeType: string;
    sizeBytes: bigint;
    uploadedById?: string;
  }) {
    return this.tenantContext.runWithContext(
      { tenantId: input.tenantId, isPlatformAdmin: false },
      async (tx) => {
        return tx.fileObject.create({
          data: {
            tenantId: input.tenantId,
            bucket: input.bucket,
            objectKey: input.objectKey,
            fileName: input.fileName,
            mimeType: input.mimeType,
            sizeBytes: input.sizeBytes,
            uploadedById: input.uploadedById,
          },
        });
      },
    );
  }

  findById(tenantId: string, id: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) =>
      tx.fileObject.findFirst({ where: { id, tenantId } }),
    );
  }
}
