import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import { toKey } from '../../../common/utils/slug';
import { PositionsRepository } from '../infrastructure/positions.repository';
import type {
  CreatePositionDto,
  PositionListQueryDto,
  UpdatePositionDto,
} from '../presentation/dto/positions.dto';

@Injectable()
export class PositionsService extends BaseCrudService<unknown, PositionsRepository> {
  protected readonly notFoundMessage = 'Position not found';

  constructor(protected readonly repo: PositionsRepository) {
    super();
  }

  list(user: AuthenticatedUser, query: PositionListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreatePositionDto) {
    const tenantId = this.tenantId(user);
    const key = dto.key ? toKey(dto.key) : toKey(dto.name);
    return this.withUniqueConflict(
      () =>
        this.repo.create(tenantId, {
          key,
          name: dto.name,
          description: dto.description,
          status: dto.status ?? 'ACTIVE',
          isSystem: false,
          tenant: { connect: { id: tenantId } },
          ...BaseAudit.createActors(user.id),
        }),
      'Position key already exists',
    );
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdatePositionDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      ...dto,
      ...BaseAudit.updateActor(user.id),
    });
  }
}
