import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import { toKey } from '../../../common/utils/slug';
import { ServicesRepository } from '../infrastructure/services.repository';
import type {
  CreateServiceDto,
  ServiceListQueryDto,
  UpdateServiceDto,
} from '../presentation/dto/services.dto';

@Injectable()
export class ServicesService extends BaseCrudService<unknown, ServicesRepository> {
  protected readonly notFoundMessage = 'Service not found';

  constructor(protected readonly repo: ServicesRepository) {
    super();
  }

  listCatalog() {
    return this.repo.listCatalog();
  }

  list(user: AuthenticatedUser, query: ServiceListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreateServiceDto) {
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
          catalog: dto.catalogId ? { connect: { id: dto.catalogId } } : undefined,
          ...BaseAudit.createActors(user.id),
        }),
      'Service key already exists',
    );
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateServiceDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      ...dto,
      ...BaseAudit.updateActor(user.id),
    });
  }
}
