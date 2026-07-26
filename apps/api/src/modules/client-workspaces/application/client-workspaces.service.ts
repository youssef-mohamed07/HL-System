import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import type { ListQueryDto } from '../../../common/dto/list-query.dto';
import { ClientWorkspacesRepository } from '../infrastructure/client-workspaces.repository';
import type {
  ClientWorkspaceListQueryDto,
  CreateClientWorkspaceDto,
  UpdateClientWorkspaceDto,
} from '../presentation/dto/client-workspaces.dto';

@Injectable()
export class ClientWorkspacesService extends BaseCrudService<unknown, ClientWorkspacesRepository> {
  protected readonly notFoundMessage = 'Client workspace not found';

  constructor(protected readonly repo: ClientWorkspacesRepository) {
    super();
  }

  protected listFilters(query: ListQueryDto): Record<string, unknown> {
    const q = query as ClientWorkspaceListQueryDto;
    return { businessUnitId: q.businessUnitId };
  }

  list(user: AuthenticatedUser, query: ClientWorkspaceListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreateClientWorkspaceDto) {
    const tenantId = this.tenantId(user);
    const created = (await this.repo.create(tenantId, {
      name: dto.name,
      company: dto.company,
      logoUrl: dto.logoUrl,
      status: dto.status ?? 'ACTIVE',
      timezone: dto.timezone ?? 'UTC',
      notes: dto.notes,
      tenant: { connect: { id: tenantId } },
      owner: dto.ownerId ? { connect: { id: dto.ownerId } } : { connect: { id: user.id } },
      businessUnit: dto.businessUnitId ? { connect: { id: dto.businessUnitId } } : undefined,
      primaryAccountManager: dto.primaryAccountManagerId
        ? { connect: { id: dto.primaryAccountManagerId } }
        : undefined,
      ...BaseAudit.createActors(user.id),
    })) as { id: string };

    if (dto.businessUnitIds?.length) {
      await this.repo.replaceBusinessUnits(tenantId, created.id, dto.businessUnitIds);
    }
    if (dto.tagIds?.length) {
      await this.repo.syncTags(tenantId, created.id, dto.tagIds, user.id);
    }
    return this.get(user, created.id);
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateClientWorkspaceDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    await this.repo.update(tenantId, id, {
      name: dto.name,
      company: dto.company,
      logoUrl: dto.logoUrl,
      status: dto.status,
      timezone: dto.timezone,
      notes: dto.notes,
      owner:
        dto.ownerId === null
          ? { disconnect: true }
          : dto.ownerId
            ? { connect: { id: dto.ownerId } }
            : undefined,
      businessUnit:
        dto.businessUnitId === null
          ? { disconnect: true }
          : dto.businessUnitId
            ? { connect: { id: dto.businessUnitId } }
            : undefined,
      primaryAccountManager:
        dto.primaryAccountManagerId === null
          ? { disconnect: true }
          : dto.primaryAccountManagerId
            ? { connect: { id: dto.primaryAccountManagerId } }
            : undefined,
      ...BaseAudit.updateActor(user.id),
    });

    if (dto.businessUnitIds) {
      await this.repo.replaceBusinessUnits(tenantId, id, dto.businessUnitIds);
    }
    if (dto.tagIds) {
      await this.repo.syncTags(tenantId, id, dto.tagIds, user.id);
    }
    return this.get(user, id);
  }
}
