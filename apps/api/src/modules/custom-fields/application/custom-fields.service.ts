import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import type { Prisma } from '@hl/database';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import type { ListQueryDto } from '../../../common/dto/list-query.dto';
import { toKey } from '../../../common/utils/slug';
import { CustomFieldsRepository } from '../infrastructure/custom-fields.repository';
import type {
  CreateCustomFieldDto,
  CustomFieldListQueryDto,
  SetCustomFieldValueDto,
  UpdateCustomFieldDto,
} from '../presentation/dto/custom-fields.dto';

@Injectable()
export class CustomFieldsService extends BaseCrudService<unknown, CustomFieldsRepository> {
  protected readonly notFoundMessage = 'Custom field not found';

  constructor(protected readonly repo: CustomFieldsRepository) {
    super();
  }

  protected listFilters(query: ListQueryDto): Record<string, unknown> {
    const q = query as CustomFieldListQueryDto;
    return { entityType: q.entityType };
  }

  list(user: AuthenticatedUser, query: CustomFieldListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreateCustomFieldDto) {
    const tenantId = this.tenantId(user);
    const key = dto.key ? toKey(dto.key) : toKey(dto.name);
    return this.withUniqueConflict(
      () =>
        this.repo.create(tenantId, {
          key,
          name: dto.name,
          description: dto.description,
          entityType: dto.entityType,
          fieldType: dto.fieldType,
          options: dto.options ?? [],
          isRequired: dto.isRequired ?? false,
          sortOrder: dto.sortOrder ?? 0,
          status: dto.status ?? 'ACTIVE',
          tenant: { connect: { id: tenantId } },
          ...BaseAudit.createActors(user.id),
        }),
      'Custom field key already exists',
    );
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateCustomFieldDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      name: dto.name,
      description: dto.description,
      options: dto.options,
      isRequired: dto.isRequired,
      sortOrder: dto.sortOrder,
      status: dto.status,
      ...BaseAudit.updateActor(user.id),
    });
  }

  async setValue(user: AuthenticatedUser, dto: SetCustomFieldValueDto) {
    const tenantId = this.tenantId(user);
    await this.get(user, dto.definitionId);
    return this.repo.upsertValue(tenantId, {
      definitionId: dto.definitionId,
      entityType: dto.entityType,
      entityId: dto.entityId,
      value: (dto.value ?? null) as Prisma.InputJsonValue,
      userId: user.id,
    });
  }

  async listValues(user: AuthenticatedUser, entityType: string, entityId: string) {
    const tenantId = this.tenantId(user);
    return this.repo.listValues(tenantId, entityType, entityId);
  }
}
