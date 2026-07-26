import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import { toKey } from '../../../common/utils/slug';
import { BusinessUnitsRepository } from '../infrastructure/business-units.repository';
import type {
  BusinessUnitListQueryDto,
  CreateBusinessUnitDto,
  UpdateBusinessUnitDto,
} from '../presentation/dto/business-units.dto';

@Injectable()
export class BusinessUnitsService extends BaseCrudService<unknown, BusinessUnitsRepository> {
  protected readonly notFoundMessage = 'Business unit not found';

  constructor(protected readonly repo: BusinessUnitsRepository) {
    super();
  }

  list(user: AuthenticatedUser, query: BusinessUnitListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreateBusinessUnitDto) {
    const tenantId = this.tenantId(user);
    const key = dto.key ? toKey(dto.key) : toKey(dto.name);
    return this.withUniqueConflict(
      () =>
        this.repo.create(tenantId, {
          key,
          name: dto.name,
          description: dto.description,
          status: dto.status ?? 'ACTIVE',
          tenant: { connect: { id: tenantId } },
          ...BaseAudit.createActors(user.id),
        }),
      'Business unit key already exists',
    );
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateBusinessUnitDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      ...dto,
      ...BaseAudit.updateActor(user.id),
    });
  }
}
