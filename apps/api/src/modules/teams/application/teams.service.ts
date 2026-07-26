import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import type { ListQueryDto } from '../../../common/dto/list-query.dto';
import { toKey } from '../../../common/utils/slug';
import { TeamsRepository } from '../infrastructure/teams.repository';
import type { CreateTeamDto, TeamListQueryDto, UpdateTeamDto } from '../presentation/dto/teams.dto';

@Injectable()
export class TeamsService extends BaseCrudService<unknown, TeamsRepository> {
  protected readonly notFoundMessage = 'Team not found';

  constructor(protected readonly repo: TeamsRepository) {
    super();
  }

  protected listFilters(query: ListQueryDto): Record<string, unknown> {
    const q = query as TeamListQueryDto;
    return { businessUnitId: q.businessUnitId };
  }

  list(user: AuthenticatedUser, query: TeamListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreateTeamDto) {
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
          businessUnit: { connect: { id: dto.businessUnitId } },
          ...BaseAudit.createActors(user.id),
        }),
      'Team key already exists',
    );
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateTeamDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      name: dto.name,
      description: dto.description,
      status: dto.status,
      businessUnit: dto.businessUnitId ? { connect: { id: dto.businessUnitId } } : undefined,
      ...BaseAudit.updateActor(user.id),
    });
  }
}
