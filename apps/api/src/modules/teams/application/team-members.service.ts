import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { ErrorCodes } from '@hl/shared';
import { BaseAudit, BaseCrudService } from '../../../common/crud';
import type { ListQueryDto } from '../../../common/dto/list-query.dto';
import { TeamMembersRepository } from '../infrastructure/team-members.repository';
import type {
  CreateTeamMemberDto,
  TeamMemberListQueryDto,
  UpdateTeamMemberDto,
} from '../presentation/dto/teams.dto';

@Injectable()
export class TeamMembersService extends BaseCrudService<unknown, TeamMembersRepository> {
  protected readonly notFoundMessage = 'Team member not found';

  constructor(protected readonly repo: TeamMembersRepository) {
    super();
  }

  protected listFilters(query: ListQueryDto): Record<string, unknown> {
    const q = query as TeamMemberListQueryDto;
    return { teamId: q.teamId, userId: q.userId };
  }

  list(user: AuthenticatedUser, query: TeamMemberListQueryDto) {
    return super.list(user, query);
  }

  async create(user: AuthenticatedUser, dto: CreateTeamMemberDto) {
    const tenantId = this.tenantId(user);
    const team = await this.repo.findTeam(tenantId, dto.teamId);
    if (!team) {
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Team not found' });
    }
    const businessUnitId = dto.businessUnitId ?? team.businessUnitId;
    return this.withUniqueConflict(
      () =>
        this.repo.create(tenantId, {
          role: dto.role ?? 'MEMBER',
          status: dto.status ?? 'ACTIVE',
          joinedAt: dto.joinedAt ? new Date(dto.joinedAt) : new Date(),
          tenant: { connect: { id: tenantId } },
          team: { connect: { id: dto.teamId } },
          user: { connect: { id: dto.userId } },
          businessUnit: { connect: { id: businessUnitId } },
          position: dto.positionId ? { connect: { id: dto.positionId } } : undefined,
          ...BaseAudit.createActors(user.id),
        }),
      'User already on this team',
    );
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateTeamMemberDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      role: dto.role,
      status: dto.status,
      joinedAt: dto.joinedAt ? new Date(dto.joinedAt) : undefined,
      businessUnit: dto.businessUnitId ? { connect: { id: dto.businessUnitId } } : undefined,
      position:
        dto.positionId === null
          ? { disconnect: true }
          : dto.positionId
            ? { connect: { id: dto.positionId } }
            : undefined,
      ...BaseAudit.updateActor(user.id),
    });
  }
}
