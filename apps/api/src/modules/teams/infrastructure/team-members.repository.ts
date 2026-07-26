import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository, BaseFilter } from '../../../common/crud';
import type { CrudDelegate, CrudTx, ListQueryInput, WhereInput } from '../../../common/crud';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

const memberInclude = {
  user: { select: { id: true, email: true, firstName: true, lastName: true } },
  team: { select: { id: true, name: true, key: true } },
  position: { select: { id: true, name: true, key: true } },
  businessUnit: { select: { id: true, name: true, key: true } },
};

const detailInclude = {
  ...memberInclude,
  team: { select: { id: true, name: true, key: true, businessUnitId: true } },
};

@Injectable()
export class TeamMembersRepository extends BaseCrudRepository {
  constructor(tenantContext: TenantContextService) {
    super(tenantContext);
  }

  protected readonly searchFields = ['user.firstName', 'user.lastName', 'user.email', 'team.name'];
  protected readonly allowedSortFields = ['createdAt', 'joinedAt', 'status', 'updatedAt'];
  protected readonly listInclude = memberInclude;
  protected readonly detailInclude = detailInclude;
  protected readonly mutationInclude = memberInclude;

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.teamMember as unknown as CrudDelegate;
  }

  protected buildExtraFilters(q: ListQueryInput & Record<string, unknown>): WhereInput[] {
    return [BaseFilter.eq('teamId', q.teamId), BaseFilter.eq('userId', q.userId)].filter(
      Boolean,
    ) as WhereInput[];
  }

  findTeam(tenantId: string, teamId: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.team.findFirst({ where: { id: teamId, tenantId, deletedAt: null } }),
    );
  }

  create(tenantId: string, data: Prisma.TeamMemberCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.TeamMemberUpdateInput) {
    return super.update(tenantId, id, data);
  }
}
