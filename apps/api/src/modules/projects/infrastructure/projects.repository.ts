import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository, BaseFilter } from '../../../common/crud';
import type { CrudDelegate, CrudTx, ListQueryInput, WhereInput } from '../../../common/crud';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

const projectListInclude = {
  client: { select: { id: true, name: true, companyName: true } },
  team: { select: { id: true, name: true, key: true } },
  owner: { select: userSelect },
  _count: {
    select: {
      members: { where: { deletedAt: null } },
      tasks: { where: { deletedAt: null } },
      deliverables: { where: { deletedAt: null } },
    },
  },
};

const projectDetailInclude = {
  ...projectListInclude,
  members: {
    where: { deletedAt: null },
    include: { user: { select: userSelect } },
    orderBy: { createdAt: 'asc' as const },
  },
  links: {
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' as const },
  },
  socialPosts: {
    where: { deletedAt: null },
    include: { assignee: { select: userSelect } },
    orderBy: [{ scheduledAt: 'asc' as const }, { createdAt: 'desc' as const }],
  },
  ads: {
    where: { deletedAt: null },
    include: { assignee: { select: userSelect } },
    orderBy: { createdAt: 'desc' as const },
  },
  tasks: {
    where: { deletedAt: null },
    include: { assignee: { select: userSelect } },
    orderBy: [{ status: 'asc' as const }, { dueDate: 'asc' as const }],
  },
  deliverables: {
    where: { deletedAt: null },
    include: {
      assignee: { select: userSelect },
      task: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' as const },
  },
};

const taskInclude = {
  project: {
    select: {
      id: true,
      name: true,
      client: { select: { id: true, name: true } },
    },
  },
  assignee: { select: userSelect },
  parentTask: { select: { id: true, name: true, status: true } },
  subtasks: {
    where: { deletedAt: null, archivedAt: null },
    select: {
      id: true,
      name: true,
      status: true,
      priority: true,
      assigneeId: true,
      dueDate: true,
      assignee: { select: userSelect },
    },
    orderBy: { createdAt: 'asc' as const },
  },
  checklistItems: {
    where: { deletedAt: null },
    orderBy: { sortOrder: 'asc' as const },
  },
  dependenciesFrom: {
    include: { toTask: { select: { id: true, name: true, status: true } } },
  },
  dependenciesTo: {
    include: { fromTask: { select: { id: true, name: true, status: true } } },
  },
  timeEntries: {
    where: { deletedAt: null },
    include: { user: { select: userSelect } },
    orderBy: { workedAt: 'desc' as const },
    take: 50,
  },
  watchers: {
    include: { user: { select: userSelect } },
  },
  attachments: {
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' as const },
  },
  _count: {
    select: {
      subtasks: true,
      checklistItems: true,
      timeEntries: true,
      comments: true,
    },
  },
};

const deliverableInclude = {
  project: {
    select: {
      id: true,
      name: true,
      client: { select: { id: true, name: true } },
    },
  },
  task: { select: { id: true, name: true } },
  assignee: { select: userSelect },
};

@Injectable()
export class ProjectsRepository extends BaseCrudRepository {
  constructor(tenantContext: TenantContextService) {
    super(tenantContext);
  }

  protected readonly searchFields = ['name', 'description'];
  protected readonly listInclude = projectListInclude;
  protected readonly detailInclude = projectDetailInclude;
  protected readonly mutationInclude = projectDetailInclude;
  protected readonly allowedSortFields = ['createdAt', 'name', 'status', 'dueDate', 'updatedAt'];

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.project as unknown as CrudDelegate;
  }

  protected buildExtraFilters(q: ListQueryInput & Record<string, unknown>): WhereInput[] {
    const filters: WhereInput[] = [BaseFilter.eq('teamId', q.teamId)].filter(
      Boolean,
    ) as WhereInput[];

    if (Array.isArray(q.clientIds) && q.clientIds.length > 0) {
      filters.push({ clientId: { in: q.clientIds as string[] } });
    } else {
      const clientEq = BaseFilter.eq('clientId', q.clientId);
      if (clientEq) filters.push(clientEq);
    }

    if (typeof q.memberUserId === 'string' && q.memberUserId) {
      filters.push({
        members: {
          some: { userId: q.memberUserId, deletedAt: null },
        },
      });
    }

    return filters;
  }

  create(tenantId: string, data: Prisma.ProjectCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.ProjectUpdateInput) {
    return super.update(tenantId, id, data);
  }

  addMember(
    tenantId: string,
    data: {
      projectId: string;
      userId: string;
      role: 'LEAD' | 'MEMBER';
      craft?:
        'ACCOUNT' | 'DESIGN' | 'COPYWRITING' | 'VIDEO' | 'SOCIAL' | 'ADS' | 'DEVELOPMENT' | 'OTHER';
    },
  ) {
    return this.withTenant(tenantId, (tx) =>
      tx.projectMember.upsert({
        where: { projectId_userId: { projectId: data.projectId, userId: data.userId } },
        create: {
          tenantId,
          projectId: data.projectId,
          userId: data.userId,
          role: data.role,
          craft: data.craft ?? 'OTHER',
        },
        update: {
          role: data.role,
          craft: data.craft ?? undefined,
          deletedAt: null,
        },
        include: { user: { select: userSelect } },
      }),
    );
  }

  createLink(tenantId: string, data: Prisma.ProjectLinkCreateInput) {
    return this.withTenant(tenantId, (tx) => tx.projectLink.create({ data }));
  }

  updateLink(tenantId: string, id: string, data: Prisma.ProjectLinkUpdateInput) {
    return this.withTenant(tenantId, (tx) => tx.projectLink.update({ where: { id }, data }));
  }

  softDeleteLink(tenantId: string, id: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.projectLink.updateMany({
        where: { id, tenantId, deletedAt: null },
        data: { deletedAt: new Date() },
      }),
    );
  }

  createSocialPost(tenantId: string, data: Prisma.SocialPostCreateInput) {
    return this.withTenant(tenantId, (tx) =>
      tx.socialPost.create({
        data,
        include: { assignee: { select: userSelect } },
      }),
    );
  }

  updateSocialPost(tenantId: string, id: string, data: Prisma.SocialPostUpdateInput) {
    return this.withTenant(tenantId, (tx) =>
      tx.socialPost.update({
        where: { id },
        data,
        include: { assignee: { select: userSelect } },
      }),
    );
  }

  findSocialPost(tenantId: string, id: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.socialPost.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { assignee: { select: userSelect } },
      }),
    );
  }

  softDeleteSocialPost(tenantId: string, id: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.socialPost.updateMany({
        where: { id, tenantId, deletedAt: null },
        data: { deletedAt: new Date() },
      }),
    );
  }

  createAd(tenantId: string, data: Prisma.ProjectAdCreateInput) {
    return this.withTenant(tenantId, (tx) =>
      tx.projectAd.create({
        data,
        include: { assignee: { select: userSelect } },
      }),
    );
  }

  updateAd(tenantId: string, id: string, data: Prisma.ProjectAdUpdateInput) {
    return this.withTenant(tenantId, (tx) =>
      tx.projectAd.update({
        where: { id },
        data,
        include: { assignee: { select: userSelect } },
      }),
    );
  }

  findAd(tenantId: string, id: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.projectAd.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { assignee: { select: userSelect } },
      }),
    );
  }

  softDeleteAd(tenantId: string, id: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.projectAd.updateMany({
        where: { id, tenantId, deletedAt: null },
        data: { deletedAt: new Date() },
      }),
    );
  }

  removeMember(tenantId: string, projectId: string, userId: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.projectMember.updateMany({
        where: { tenantId, projectId, userId, deletedAt: null },
        data: { deletedAt: new Date() },
      }),
    );
  }

  listTasks(tenantId: string, q: ListQueryInput & Record<string, unknown>) {
    return this.withTenant(tenantId, async (tx) => {
      const where: Prisma.TaskWhereInput = {
        tenantId,
        deletedAt: q.deletedOnly ? { not: null } : null,
        archivedAt: q.includeArchived ? undefined : null,
        projectId: typeof q.projectId === 'string' ? q.projectId : undefined,
        parentTaskId:
          typeof q.parentTaskId === 'string' ? q.parentTaskId : q.rootOnly ? null : undefined,
        assigneeId:
          q.scope === 'mine' && typeof q.currentUserId === 'string'
            ? q.currentUserId
            : typeof q.assigneeId === 'string'
              ? q.assigneeId
              : undefined,
        status:
          typeof q.status === 'string' ? (q.status as Prisma.EnumTaskStatusFilter) : undefined,
        ...(Array.isArray(q.clientIds)
          ? { project: { clientId: { in: q.clientIds as string[] } } }
          : typeof q.memberUserId === 'string' && q.memberUserId
            ? {
                project: {
                  members: { some: { userId: q.memberUserId, deletedAt: null } },
                },
              }
            : {}),
        OR: q.search
          ? [
              { name: { contains: String(q.search), mode: 'insensitive' } },
              { description: { contains: String(q.search), mode: 'insensitive' } },
            ]
          : undefined,
      };
      const page = Number(q.page) || 1;
      const limit = Number(q.limit) || 20;
      const [items, total] = await Promise.all([
        tx.task.findMany({
          where,
          include: taskInclude,
          orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.task.count({ where }),
      ]);
      return { items, total };
    });
  }

  findTask(tenantId: string, id: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.task.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: taskInclude,
      }),
    );
  }

  createTask(tenantId: string, data: Prisma.TaskCreateInput) {
    return this.withTenant(tenantId, (tx) => tx.task.create({ data, include: taskInclude }));
  }

  updateTask(tenantId: string, id: string, data: Prisma.TaskUpdateInput) {
    return this.withTenant(tenantId, (tx) =>
      tx.task.update({ where: { id }, data, include: taskInclude }),
    );
  }

  softDeleteTasks(tenantId: string, ids: string[], updatedById: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.task.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }

  listDeliverables(tenantId: string, q: ListQueryInput & Record<string, unknown>) {
    return this.withTenant(tenantId, async (tx) => {
      const projectScope: Prisma.ProjectWhereInput | undefined = Array.isArray(q.clientIds)
        ? { clientId: { in: q.clientIds as string[] } }
        : typeof q.memberUserId === 'string' && q.memberUserId
          ? { members: { some: { userId: q.memberUserId, deletedAt: null } } }
          : undefined;
      const where: Prisma.DeliverableWhereInput = {
        tenantId,
        deletedAt: q.deletedOnly ? { not: null } : null,
        projectId: typeof q.projectId === 'string' ? q.projectId : undefined,
        taskId: typeof q.taskId === 'string' ? q.taskId : undefined,
        status:
          typeof q.status === 'string'
            ? (q.status as Prisma.EnumDeliverableStatusFilter)
            : undefined,
        ...(projectScope ? { project: projectScope } : {}),
        OR: q.search
          ? [
              { name: { contains: String(q.search), mode: 'insensitive' } },
              { description: { contains: String(q.search), mode: 'insensitive' } },
            ]
          : undefined,
      };
      const page = Number(q.page) || 1;
      const limit = Number(q.limit) || 20;
      const [items, total] = await Promise.all([
        tx.deliverable.findMany({
          where,
          include: deliverableInclude,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.deliverable.count({ where }),
      ]);
      return { items, total };
    });
  }

  findDeliverable(tenantId: string, id: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.deliverable.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: deliverableInclude,
      }),
    );
  }

  createDeliverable(tenantId: string, data: Prisma.DeliverableCreateInput) {
    return this.withTenant(tenantId, (tx) =>
      tx.deliverable.create({ data, include: deliverableInclude }),
    );
  }

  updateDeliverable(tenantId: string, id: string, data: Prisma.DeliverableUpdateInput) {
    return this.withTenant(tenantId, (tx) =>
      tx.deliverable.update({ where: { id }, data, include: deliverableInclude }),
    );
  }

  softDeleteDeliverables(tenantId: string, ids: string[], updatedById: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.deliverable.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }

  listComments(tenantId: string, target: { taskId?: string; deliverableId?: string }) {
    return this.withTenant(tenantId, (tx) =>
      tx.workComment.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(target.taskId ? { taskId: target.taskId } : {}),
          ...(target.deliverableId ? { deliverableId: target.deliverableId } : {}),
        },
        include: {
          author: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
        orderBy: { createdAt: 'asc' },
        take: 200,
      }),
    );
  }

  createComment(
    tenantId: string,
    data: {
      projectId: string;
      taskId?: string;
      deliverableId?: string;
      authorId: string;
      body: string;
    },
  ) {
    return this.withTenant(tenantId, (tx) =>
      tx.workComment.create({
        data: {
          tenantId,
          projectId: data.projectId,
          taskId: data.taskId,
          deliverableId: data.deliverableId,
          authorId: data.authorId,
          body: data.body,
        },
        include: {
          author: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      }),
    );
  }

  createChecklistItem(tenantId: string, taskId: string, title: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.taskChecklistItem.create({ data: { tenantId, taskId, title } }),
    );
  }

  toggleChecklistItem(tenantId: string, itemId: string, done: boolean) {
    return this.withTenant(tenantId, (tx) =>
      tx.taskChecklistItem.update({ where: { id: itemId }, data: { done } }),
    );
  }

  createDependency(tenantId: string, fromTaskId: string, toTaskId: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.taskDependency.create({ data: { tenantId, fromTaskId, toTaskId } }),
    );
  }

  createTimeEntry(
    tenantId: string,
    taskId: string,
    userId: string,
    minutes: number,
    note?: string,
  ) {
    return this.withTenant(tenantId, (tx) =>
      tx.timeEntry.create({
        data: {
          tenantId,
          taskId,
          userId,
          minutes,
          note,
          workedAt: new Date(),
        },
      }),
    );
  }

  deleteChecklistItem(tenantId: string, itemId: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.taskChecklistItem.updateMany({
        where: { id: itemId, tenantId, deletedAt: null },
        data: { deletedAt: new Date() },
      }),
    );
  }

  deleteDependency(tenantId: string, id: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.taskDependency.deleteMany({ where: { id, tenantId } }),
    );
  }

  archiveTasks(tenantId: string, ids: string[], archived: boolean, updatedById: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.task.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: {
          archivedAt: archived ? new Date() : null,
          updatedById,
        },
      }),
    );
  }

  async duplicateTask(tenantId: string, id: string, userId: string) {
    return this.withTenant(tenantId, async (tx) => {
      const source = await tx.task.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { checklistItems: { where: { deletedAt: null } } },
      });
      if (!source) return null;
      const clone = await tx.task.create({
        data: {
          tenantId,
          projectId: source.projectId,
          parentTaskId: source.parentTaskId,
          name: `${source.name} (copy)`,
          description: source.description,
          kind: source.kind,
          status: 'TODO',
          priority: source.priority,
          dueDate: source.dueDate,
          estimatedHours: source.estimatedHours,
          recurrenceRule: source.recurrenceRule,
          assigneeId: source.assigneeId,
          createdById: userId,
          updatedById: userId,
        },
        include: taskInclude,
      });
      for (const item of source.checklistItems) {
        await tx.taskChecklistItem.create({
          data: {
            tenantId,
            taskId: clone.id,
            title: item.title,
            sortOrder: item.sortOrder,
            done: false,
          },
        });
      }
      return tx.task.findFirst({ where: { id: clone.id }, include: taskInclude });
    });
  }

  upsertWatcher(tenantId: string, taskId: string, userId: string, kind: 'FOLLOWER' | 'WATCHER') {
    return this.withTenant(tenantId, (tx) =>
      tx.taskWatcher.upsert({
        where: {
          tenantId_taskId_userId_kind: { tenantId, taskId, userId, kind },
        },
        create: { tenantId, taskId, userId, kind },
        update: {},
        include: { user: { select: userSelect } },
      }),
    );
  }

  removeWatcher(tenantId: string, taskId: string, userId: string, kind?: 'FOLLOWER' | 'WATCHER') {
    return this.withTenant(tenantId, (tx) =>
      tx.taskWatcher.deleteMany({
        where: {
          tenantId,
          taskId,
          userId,
          ...(kind ? { kind } : {}),
        },
      }),
    );
  }

  createAttachment(
    tenantId: string,
    taskId: string,
    data: {
      fileName: string;
      fileUrl?: string;
      mimeType?: string;
      fileId?: string;
      createdById?: string;
    },
  ) {
    return this.withTenant(tenantId, (tx) =>
      tx.taskAttachment.create({
        data: {
          tenantId,
          taskId,
          fileName: data.fileName,
          fileUrl: data.fileUrl,
          mimeType: data.mimeType,
          fileId: data.fileId,
          createdById: data.createdById,
        },
      }),
    );
  }

  deleteAttachment(tenantId: string, id: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.taskAttachment.updateMany({
        where: { id, tenantId, deletedAt: null },
        data: { deletedAt: new Date() },
      }),
    );
  }

  sumTimeMinutes(tenantId: string, taskId: string) {
    return this.withTenant(tenantId, async (tx) => {
      const agg = await tx.timeEntry.aggregate({
        where: { tenantId, taskId, deletedAt: null },
        _sum: { minutes: true },
      });
      return agg._sum.minutes ?? 0;
    });
  }
}
