import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import type { ListQueryDto } from '../../../common/dto/list-query.dto';
import { toKey } from '../../../common/utils/slug';
import { DepartmentsRepository } from '../infrastructure/departments.repository';
import type {
  CreateDepartmentDto,
  DepartmentListQueryDto,
  UpdateDepartmentDto,
} from '../presentation/dto/departments.dto';

@Injectable()
export class DepartmentsService extends BaseCrudService<unknown, DepartmentsRepository> {
  protected readonly notFoundMessage = 'Department not found';

  constructor(protected readonly repo: DepartmentsRepository) {
    super();
  }

  protected listFilters(query: ListQueryDto): Record<string, unknown> {
    const q = query as DepartmentListQueryDto;
    return { businessUnitId: q.businessUnitId };
  }

  list(user: AuthenticatedUser, query: DepartmentListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreateDepartmentDto) {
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
          businessUnit: dto.businessUnitId ? { connect: { id: dto.businessUnitId } } : undefined,
          ...BaseAudit.createActors(user.id),
        }),
      'Department key already exists',
    );
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateDepartmentDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      name: dto.name,
      description: dto.description,
      status: dto.status,
      businessUnit:
        dto.businessUnitId === null
          ? { disconnect: true }
          : dto.businessUnitId
            ? { connect: { id: dto.businessUnitId } }
            : undefined,
      ...BaseAudit.updateActor(user.id),
    });
  }
}
