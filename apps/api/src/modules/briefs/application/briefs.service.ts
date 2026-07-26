import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BRIEF_TEMPLATE_CATALOG } from '@hl/shared';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { NotificationsService } from '../../notifications/application/notifications.service';
import {
  isExternalClient,
  resolveExternalClientId,
} from '../../projects/application/client-privacy';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';

const TASK_KINDS = new Set(['GENERAL', 'DESIGN', 'COPY', 'SOCIAL', 'ADS', 'VIDEO']);

@Injectable()
export class BriefsService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationsService,
  ) {}

  private briefInclude() {
    return {
      client: { select: { id: true, name: true, accountManagerId: true } },
      project: { select: { id: true, name: true, status: true } },
      template: true,
      assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
      reviewedBy: { select: { id: true, firstName: true, lastName: true } },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
      tasks: {
        where: { deletedAt: null },
        select: {
          id: true,
          name: true,
          status: true,
          kind: true,
          assigneeId: true,
          assignee: { select: { id: true, firstName: true, lastName: true } },
        },
      },
    };
  }

  async ensureTemplates(tenantId: string, tx: any) {
    const existing = (await tx.briefTemplate.findMany({
      where: { tenantId, deletedAt: null },
    })) as Array<{ id: string; serviceKey: string }>;
    const byKey = new Map(existing.map((t) => [t.serviceKey, t] as const));

    for (const def of BRIEF_TEMPLATE_CATALOG) {
      const current = byKey.get(def.serviceKey);
      const schemaJson = { fields: def.fields };
      const taskBlueprint = def.taskBlueprint;
      if (!current) {
        await tx.briefTemplate.create({
          data: {
            tenantId,
            serviceKey: def.serviceKey,
            name: def.name,
            schemaJson,
            taskBlueprint,
          },
        });
      } else {
        // Keep seeded templates in sync with catalog (idempotent upgrade).
        await tx.briefTemplate.update({
          where: { id: current.id },
          data: {
            name: def.name,
            schemaJson,
            taskBlueprint,
          },
        });
      }
    }

    return tx.briefTemplate.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  templates(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      this.ensureTemplates(tenantId, tx),
    );
  }

  list(user: AuthenticatedUser, opts: { clientId?: string; status?: string } = {}) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      let clientId = opts.clientId;
      if (!clientId && isExternalClient(user)) {
        clientId = (await resolveExternalClientId(tx, user, tenantId)) ?? '__none__';
      }
      return tx.brief.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(clientId ? { clientId } : {}),
          ...(opts.status ? { status: opts.status as any } : {}),
        },
        include: this.briefInclude(),
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    });
  }

  async get(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const brief = await tx.brief.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: this.briefInclude(),
      });
      if (!brief) throw new NotFoundException('Brief not found');
      return brief;
    });
  }

  async create(
    user: AuthenticatedUser,
    dto: {
      title: string;
      clientId?: string;
      serviceKey: string;
      payload?: object;
      templateId?: string;
      projectId?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const createdById = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      await this.ensureTemplates(tenantId, tx);

      let clientId = dto.clientId;
      if (!clientId && isExternalClient(user)) {
        const byEmail = await tx.crmClient.findFirst({
          where: { tenantId, deletedAt: null, email: user.email ?? undefined },
          orderBy: { createdAt: 'asc' },
        });
        const fromProject = !byEmail
          ? await tx.project.findFirst({
              where: { tenantId, deletedAt: null },
              orderBy: { createdAt: 'asc' },
              select: { clientId: true },
            })
          : null;
        clientId = byEmail?.id ?? fromProject?.clientId;
      }
      if (!clientId) {
        throw new BadRequestException('clientId is required');
      }

      let templateId = dto.templateId;
      if (!templateId) {
        const template = await tx.briefTemplate.findFirst({
          where: { tenantId, serviceKey: dto.serviceKey, deletedAt: null },
        });
        templateId = template?.id;
      }
      return tx.brief.create({
        data: {
          tenantId,
          title: dto.title,
          clientId,
          serviceKey: dto.serviceKey,
          payload: dto.payload ?? {},
          templateId,
          projectId: dto.projectId,
          createdById,
          status: 'DRAFT',
        },
        include: this.briefInclude(),
      });
    });
  }

  async update(
    user: AuthenticatedUser,
    id: string,
    dto: { title?: string; payload?: object; serviceKey?: string; templateId?: string },
  ) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const brief = await tx.brief.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!brief) throw new NotFoundException('Brief not found');
      if (!['DRAFT', 'REJECTED'].includes(brief.status)) {
        throw new BadRequestException('Only draft or rejected briefs can be edited');
      }
      return tx.brief.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.payload !== undefined ? { payload: dto.payload } : {}),
          ...(dto.serviceKey !== undefined ? { serviceKey: dto.serviceKey } : {}),
          ...(dto.templateId !== undefined ? { templateId: dto.templateId } : {}),
          ...(brief.status === 'REJECTED' ? { status: 'DRAFT', reviewNote: null } : {}),
        },
        include: this.briefInclude(),
      });
    });
  }

  async submit(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const brief = await tx.brief.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { client: true },
      });
      if (!brief) throw new NotFoundException('Brief not found');
      if (!['DRAFT', 'REJECTED'].includes(brief.status)) {
        throw new BadRequestException('Brief cannot be submitted from current status');
      }
      const updated = await tx.brief.update({
        where: { id },
        data: { status: 'SUBMITTED' },
        include: this.briefInclude(),
      });
      if (brief.client.accountManagerId) {
        await this.notifications.notify({
          tenantId,
          userId: brief.client.accountManagerId,
          type: 'brief.submitted',
          title: 'New brief submitted',
          body: brief.title,
          linkUrl: `/app/briefs?id=${brief.id}`,
          resource: 'brief',
          resourceId: brief.id,
        });
      }
      return updated;
    });
  }

  async startReview(user: AuthenticatedUser, id: string) {
    if (isExternalClient(user)) throw new ForbiddenException('Clients cannot review briefs');
    const tenantId = tenantIdOf(user);
    const reviewerId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const brief = await tx.brief.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!brief) throw new NotFoundException('Brief not found');
      if (brief.status !== 'SUBMITTED') {
        throw new BadRequestException('Only submitted briefs can enter review');
      }
      return tx.brief.update({
        where: { id },
        data: {
          status: 'IN_REVIEW',
          assigneeId: reviewerId,
          reviewedAt: new Date(),
        },
        include: this.briefInclude(),
      });
    });
  }

  async reject(user: AuthenticatedUser, id: string, reviewNote?: string) {
    if (isExternalClient(user)) throw new ForbiddenException('Clients cannot reject briefs');
    const tenantId = tenantIdOf(user);
    const reviewerId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const brief = await tx.brief.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { createdBy: true },
      });
      if (!brief) throw new NotFoundException('Brief not found');
      if (!['SUBMITTED', 'IN_REVIEW'].includes(brief.status)) {
        throw new BadRequestException('Brief cannot be rejected from current status');
      }
      const updated = await tx.brief.update({
        where: { id },
        data: {
          status: 'REJECTED',
          reviewNote: reviewNote ?? null,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
        },
        include: this.briefInclude(),
      });
      if (brief.createdById) {
        await this.notifications.notify({
          tenantId,
          userId: brief.createdById,
          type: 'brief.rejected',
          title: 'Brief needs changes',
          body: reviewNote || brief.title,
          linkUrl: `/app/briefs?id=${brief.id}`,
          resource: 'brief',
          resourceId: brief.id,
        });
      }
      return updated;
    });
  }

  async accept(
    user: AuthenticatedUser,
    id: string,
    opts: {
      spawnTasks?: boolean;
      teamId?: string;
      memberIds?: string[];
      assigneeId?: string;
    } = {},
  ) {
    if (isExternalClient(user)) throw new ForbiddenException('Clients cannot accept briefs');
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    const spawnTasks = opts.spawnTasks !== false;

    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      await this.ensureTemplates(tenantId, tx);
      const brief = await tx.brief.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { template: true, client: true },
      });
      if (!brief) throw new NotFoundException('Brief not found');
      if (!['SUBMITTED', 'IN_REVIEW'].includes(brief.status)) {
        throw new BadRequestException('Only submitted/in-review briefs can be accepted');
      }

      // Resolve template by service key if missing
      let template = brief.template;
      if (!template) {
        template = await tx.briefTemplate.findFirst({
          where: { tenantId, serviceKey: brief.serviceKey, deletedAt: null },
        });
        if (template) {
          await tx.brief.update({ where: { id }, data: { templateId: template.id } });
        }
      }

      let projectId = brief.projectId;
      if (!projectId) {
        const project = await tx.project.create({
          data: {
            tenantId,
            clientId: brief.clientId,
            teamId: opts.teamId,
            ownerId: opts.assigneeId ?? actorId,
            name: brief.title,
            description: `Created from brief · ${brief.serviceKey}`,
            status: 'ACTIVE',
            createdById: actorId,
            updatedById: actorId,
          },
        });
        projectId = project.id;
      } else if (opts.teamId) {
        await tx.project.update({
          where: { id: projectId },
          data: { teamId: opts.teamId, updatedById: actorId },
        });
      }

      // Assign team members to project
      const memberIds = new Set<string>(opts.memberIds ?? []);
      if (opts.assigneeId) memberIds.add(opts.assigneeId);
      if (opts.teamId && memberIds.size === 0) {
        const roster = await tx.teamMember.findMany({
          where: { tenantId, teamId: opts.teamId, deletedAt: null, status: 'ACTIVE' },
          select: { userId: true },
        });
        for (const m of roster) memberIds.add(m.userId);
      }
      memberIds.add(actorId);

      for (const userId of memberIds) {
        const existing = await tx.projectMember.findFirst({
          where: { tenantId, projectId: projectId!, userId, deletedAt: null },
        });
        if (!existing) {
          await tx.projectMember.create({
            data: {
              tenantId,
              projectId: projectId!,
              userId,
              role: userId === actorId ? 'LEAD' : 'MEMBER',
              craft: 'OTHER',
            },
          });
        }
      }

      const blueprint = Array.isArray(template?.taskBlueprint)
        ? (template!.taskBlueprint as Array<{ name: string; kind?: string }>)
        : [{ name: 'Kickoff delivery', kind: 'GENERAL' }];

      const createdTasks = [];
      if (spawnTasks) {
        const existingCount = await tx.task.count({
          where: { tenantId, briefId: brief.id, deletedAt: null },
        });
        if (existingCount === 0) {
          const assignees = [...memberIds];
          let i = 0;
          for (const item of blueprint) {
            const kind = item.kind && TASK_KINDS.has(item.kind) ? item.kind : 'GENERAL';
            const assigneeId =
              opts.assigneeId ?? (assignees.length ? assignees[i % assignees.length] : actorId);
            i += 1;
            const task = await tx.task.create({
              data: {
                tenantId,
                projectId: projectId!,
                briefId: brief.id,
                name: item.name,
                kind: kind as any,
                status: 'TODO',
                assigneeId,
                createdById: actorId,
                updatedById: actorId,
              },
            });
            createdTasks.push(task);
          }
        }
      }

      const updated = await tx.brief.update({
        where: { id },
        data: {
          status: 'ACCEPTED',
          projectId,
          assigneeId: opts.assigneeId ?? brief.assigneeId ?? actorId,
          reviewedById: actorId,
          reviewedAt: new Date(),
          reviewNote: null,
          templateId: template?.id ?? brief.templateId,
        },
        include: this.briefInclude(),
      });

      return { ...updated, spawnedTaskCount: createdTasks.length };
    });
  }

  async assign(
    user: AuthenticatedUser,
    id: string,
    dto: { assigneeId?: string; teamId?: string; memberIds?: string[] },
  ) {
    if (isExternalClient(user)) throw new ForbiddenException('Clients cannot assign briefs');
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const brief = await tx.brief.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { tasks: { where: { deletedAt: null } } },
      });
      if (!brief) throw new NotFoundException('Brief not found');
      if (!brief.projectId) {
        throw new BadRequestException('Accept the brief before assigning the team');
      }

      if (dto.teamId) {
        await tx.project.update({
          where: { id: brief.projectId },
          data: { teamId: dto.teamId },
        });
      }

      const memberIds = new Set<string>(dto.memberIds ?? []);
      if (dto.assigneeId) memberIds.add(dto.assigneeId);
      if (dto.teamId && memberIds.size === 0) {
        const roster = await tx.teamMember.findMany({
          where: { tenantId, teamId: dto.teamId, deletedAt: null, status: 'ACTIVE' },
          select: { userId: true },
        });
        for (const m of roster) memberIds.add(m.userId);
      }

      for (const userId of memberIds) {
        const existing = await tx.projectMember.findFirst({
          where: { tenantId, projectId: brief.projectId!, userId, deletedAt: null },
        });
        if (!existing) {
          await tx.projectMember.create({
            data: {
              tenantId,
              projectId: brief.projectId!,
              userId,
              role: 'MEMBER',
              craft: 'OTHER',
            },
          });
        }
      }

      // Round-robin unassigned tasks
      const open = brief.tasks.filter((t) => !t.assigneeId);
      const roster = [...memberIds];
      if (roster.length && open.length) {
        for (let i = 0; i < open.length; i++) {
          await tx.task.update({
            where: { id: open[i]!.id },
            data: { assigneeId: roster[i % roster.length] },
          });
        }
      }

      return tx.brief.update({
        where: { id },
        data: {
          ...(dto.assigneeId ? { assigneeId: dto.assigneeId } : {}),
        },
        include: this.briefInclude(),
      });
    });
  }
}
