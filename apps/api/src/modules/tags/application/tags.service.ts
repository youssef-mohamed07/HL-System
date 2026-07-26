import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import { TagsRepository } from '../infrastructure/tags.repository';
import type {
  AssignTagDto,
  CreateTagDto,
  TagListQueryDto,
  UpdateTagDto,
} from '../presentation/dto/tags.dto';

@Injectable()
export class TagsService extends BaseCrudService<unknown, TagsRepository> {
  protected readonly notFoundMessage = 'Tag not found';

  constructor(protected readonly repo: TagsRepository) {
    super();
  }

  list(user: AuthenticatedUser, query: TagListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreateTagDto) {
    const tenantId = this.tenantId(user);
    return this.withUniqueConflict(
      () =>
        this.repo.create(tenantId, {
          name: dto.name,
          color: dto.color ?? '#0F766E',
          description: dto.description,
          tenant: { connect: { id: tenantId } },
          ...BaseAudit.createActors(user.id),
        }),
      'Tag name already exists',
    );
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateTagDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      ...dto,
      ...BaseAudit.updateActor(user.id),
    });
  }

  async assign(user: AuthenticatedUser, dto: AssignTagDto) {
    const tenantId = this.tenantId(user);
    await this.get(user, dto.tagId);
    return this.withUniqueConflict(
      () =>
        this.repo.assign(tenantId, {
          entityType: dto.entityType as never,
          entityId: dto.entityId,
          tenant: { connect: { id: tenantId } },
          tag: { connect: { id: dto.tagId } },
        }),
      'Tag already assigned',
    );
  }

  async listForEntity(user: AuthenticatedUser, entityType: string, entityId: string) {
    const tenantId = this.tenantId(user);
    return this.repo.listAssignments(tenantId, entityType, entityId);
  }

  async unassign(user: AuthenticatedUser, assignmentId: string) {
    const tenantId = this.tenantId(user);
    const result = await this.repo.unassign(tenantId, assignmentId, user.id);
    return { deleted: result.count };
  }
}
