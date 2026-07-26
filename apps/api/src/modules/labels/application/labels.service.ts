import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import { LabelsRepository } from '../infrastructure/labels.repository';
import type {
  AssignLabelDto,
  CreateLabelDto,
  LabelListQueryDto,
  UpdateLabelDto,
} from '../presentation/dto/labels.dto';

@Injectable()
export class LabelsService extends BaseCrudService<unknown, LabelsRepository> {
  protected readonly notFoundMessage = 'Label not found';

  constructor(protected readonly repo: LabelsRepository) {
    super();
  }

  list(user: AuthenticatedUser, query: LabelListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreateLabelDto) {
    const tenantId = this.tenantId(user);
    return this.withUniqueConflict(
      () =>
        this.repo.create(tenantId, {
          name: dto.name,
          color: dto.color ?? '#334155',
          description: dto.description,
          tenant: { connect: { id: tenantId } },
          ...BaseAudit.createActors(user.id),
        }),
      'Label name already exists',
    );
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateLabelDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      ...dto,
      ...BaseAudit.updateActor(user.id),
    });
  }

  async assign(user: AuthenticatedUser, dto: AssignLabelDto) {
    const tenantId = this.tenantId(user);
    await this.get(user, dto.labelId);
    return this.withUniqueConflict(
      () =>
        this.repo.assign(tenantId, {
          entityType: dto.entityType as never,
          entityId: dto.entityId,
          tenant: { connect: { id: tenantId } },
          label: { connect: { id: dto.labelId } },
        }),
      'Label already assigned',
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
