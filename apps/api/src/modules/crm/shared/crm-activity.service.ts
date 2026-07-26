import { Injectable } from '@nestjs/common';
import { Prisma } from '@hl/database';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

@Injectable()
export class CrmActivityService {
  constructor(private readonly tenantContext: TenantContextService) {}

  log(
    tenantId: string,
    input: {
      clientId: string;
      dealId?: string | null;
      type: string;
      title: string;
      body?: string | null;
      metadata?: Prisma.InputJsonValue;
      userId: string;
      occurredAt?: Date;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmActivity.create({
        data: {
          tenantId,
          clientId: input.clientId,
          dealId: input.dealId ?? undefined,
          type: input.type as never,
          title: input.title,
          body: input.body ?? undefined,
          metadata: input.metadata ?? {},
          occurredAt: input.occurredAt ?? new Date(),
          createdById: input.userId,
          updatedById: input.userId,
        },
      }),
    );
  }
}
