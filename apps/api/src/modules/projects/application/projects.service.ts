import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { ErrorCodes } from '@hl/shared';
import { BaseAudit, BaseCrudService, BasePagination } from '../../../common/crud';
import type { ListQueryDto } from '../../../common/dto/list-query.dto';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { EventsGateway } from '../../../infrastructure/realtime/events.gateway';
import { ApprovalsService } from '../../approvals/application/approvals.service';
import { NotificationsService } from '../../notifications/application/notifications.service';
import { ProjectsRepository } from '../infrastructure/projects.repository';
import {
  isProjectVisibleToScope,
  resolveDeliveryScope,
  sanitizeForClient,
  type DeliveryScope,
} from './client-privacy';
import type {
  AddProjectMemberDto,
  CreateDeliverableDto,
  CreateProjectAdDto,
  CreateProjectDto,
  CreateProjectLinkDto,
  CreateSocialPostDto,
  CreateTaskDto,
  DeliverableListQueryDto,
  ProjectListQueryDto,
  AttachDeliverableWorkDto,
  SubmitDeliverableDto,
  SubmitTaskDto,
  TaskListQueryDto,
  UpdateDeliverableDto,
  UpdateProjectAdDto,
  UpdateProjectDto,
  UpdateProjectLinkDto,
  UpdateSocialPostDto,
  UpdateTaskDto,
} from '../presentation/dto/projects.dto';

@Injectable()
export class ProjectsService extends BaseCrudService<unknown, ProjectsRepository> {
  protected readonly notFoundMessage = 'Project not found';

  constructor(
    protected readonly repo: ProjectsRepository,
    private readonly tenantContext: TenantContextService,
    private readonly events: EventsGateway,
    @Inject(forwardRef(() => ApprovalsService))
    private readonly approvals: ApprovalsService,
    private readonly notifications: NotificationsService,
  ) {
    super();
  }

  protected listFilters(query: ListQueryDto): Record<string, unknown> {
    const q = query as ProjectListQueryDto;
    return { clientId: q.clientId, teamId: q.teamId };
  }

  private async deliveryScope(user: AuthenticatedUser): Promise<DeliveryScope> {
    const tenantId = this.tenantId(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      resolveDeliveryScope(tx, user, tenantId),
    );
  }

  private scopeListArgs(scope: DeliveryScope): Record<string, unknown> {
    if (scope.mode === 'clients') return { clientIds: scope.clientIds };
    if (scope.mode === 'member') return { memberUserId: scope.userId };
    return {};
  }

  private async assertProjectVisible(user: AuthenticatedUser, id: string) {
    const project = (await this.repo.findById(this.tenantId(user), id)) as {
      id: string;
      clientId?: string | null;
      members?: Array<{ userId?: string | null; deletedAt?: Date | null }>;
    } | null;
    if (!project) {
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: this.notFoundMessage });
    }
    const scope = await this.deliveryScope(user);
    if (!isProjectVisibleToScope(scope, project)) {
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: this.notFoundMessage });
    }
    return project;
  }

  async list(user: AuthenticatedUser, query: ListQueryDto) {
    const tenantId = this.tenantId(user);
    const q = this.normalize(query);
    const scope = await this.deliveryScope(user);
    const filters = this.listFilters(query);
    // Clients cannot widen scope via query.clientId.
    if (scope.mode === 'clients') {
      delete (filters as { clientId?: string }).clientId;
    } else if (scope.mode === 'member') {
      delete (filters as { clientId?: string }).clientId;
    } else if (
      typeof (filters as { clientId?: string }).clientId === 'string' &&
      (filters as { clientId?: string }).clientId
    ) {
      // elevated users may still filter by client
    }
    const { items, total } = await this.repo.list(tenantId, {
      ...q,
      ...filters,
      ...this.scopeListArgs(scope),
    });
    return BasePagination.toOffsetResult(sanitizeForClient(user, items), total, q.page, q.limit);
  }

  async get(user: AuthenticatedUser, id: string) {
    await this.assertProjectVisible(user, id);
    return sanitizeForClient(user, await super.get(user, id));
  }

  async create(user: AuthenticatedUser, dto: CreateProjectDto) {
    const tenantId = this.tenantId(user);
    const project = await this.repo.create(tenantId, {
      name: dto.name,
      description: dto.description,
      status: dto.status ?? 'ACTIVE',
      startDate: dto.startDate ? new Date(dto.startDate) : undefined,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      tenant: { connect: { id: tenantId } },
      client: { connect: { id: dto.clientId } },
      team: dto.teamId ? { connect: { id: dto.teamId } } : undefined,
      owner: dto.ownerId
        ? { connect: { id: dto.ownerId } }
        : user.id
          ? { connect: { id: user.id } }
          : undefined,
      ...BaseAudit.createActors(user.id),
    });

    const memberIds = new Set<string>(dto.memberIds ?? []);
    if (user.id) memberIds.add(user.id);
    if (dto.ownerId) memberIds.add(dto.ownerId);

    for (const userId of memberIds) {
      await this.repo.addMember(tenantId, {
        projectId: (project as { id: string }).id,
        userId,
        role: userId === (dto.ownerId ?? user.id) ? 'LEAD' : 'MEMBER',
      });
    }

    return this.get(user, (project as { id: string }).id);
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateProjectDto) {
    await this.get(user, id);
    const tenantId = this.tenantId(user);
    return this.repo.update(tenantId, id, {
      name: dto.name,
      description: dto.description,
      status: dto.status,
      startDate:
        dto.startDate === null ? null : dto.startDate ? new Date(dto.startDate) : undefined,
      dueDate: dto.dueDate === null ? null : dto.dueDate ? new Date(dto.dueDate) : undefined,
      client: dto.clientId ? { connect: { id: dto.clientId } } : undefined,
      team:
        dto.teamId === null
          ? { disconnect: true }
          : dto.teamId
            ? { connect: { id: dto.teamId } }
            : undefined,
      owner:
        dto.ownerId === null
          ? { disconnect: true }
          : dto.ownerId
            ? { connect: { id: dto.ownerId } }
            : undefined,
      ...BaseAudit.updateActor(user.id),
    });
  }

  async addMember(user: AuthenticatedUser, projectId: string, dto: AddProjectMemberDto) {
    await this.get(user, projectId);
    return this.repo.addMember(this.tenantId(user), {
      projectId,
      userId: dto.userId,
      role: dto.role ?? 'MEMBER',
      craft: dto.craft ?? 'OTHER',
    });
  }

  async removeMember(user: AuthenticatedUser, projectId: string, userId: string) {
    await this.get(user, projectId);
    await this.repo.removeMember(this.tenantId(user), projectId, userId);
    return { ok: true };
  }

  async listTasks(user: AuthenticatedUser, query: TaskListQueryDto) {
    const tenantId = this.tenantId(user);
    const q = this.normalize(query);
    const scope = await this.deliveryScope(user);
    const { items, total } = await this.repo.listTasks(tenantId, {
      ...q,
      projectId: query.projectId,
      assigneeId: query.assigneeId,
      parentTaskId: query.parentTaskId,
      includeArchived: query.includeArchived,
      scope: query.scope,
      currentUserId: user.id,
      status: query.status,
      ...this.scopeListArgs(scope),
    });
    const enriched = items.map((t: any) => this.enrichTask(t));
    return BasePagination.toOffsetResult(sanitizeForClient(user, enriched), total, q.page, q.limit);
  }

  private enrichTask(task: any) {
    const minutes = Array.isArray(task.timeEntries)
      ? task.timeEntries.reduce((sum: number, e: { minutes?: number }) => sum + (e.minutes ?? 0), 0)
      : 0;
    return {
      ...task,
      actualHours: Math.round((minutes / 60) * 100) / 100,
      estimatedHours: task.estimatedHours != null ? Number(task.estimatedHours) : null,
    };
  }

  async getTask(user: AuthenticatedUser, id: string) {
    const task = await this.repo.findTask(this.tenantId(user), id);
    if (!task)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Task not found' });
    const projectId =
      (task as { projectId?: string; project?: { id?: string } }).projectId ??
      (task as { project?: { id?: string } }).project?.id;
    if (projectId) await this.assertProjectVisible(user, projectId);
    return sanitizeForClient(user, this.enrichTask(task));
  }

  async createTask(user: AuthenticatedUser, dto: CreateTaskDto) {
    await this.get(user, dto.projectId);
    const tenantId = this.tenantId(user);
    const created = await this.repo.createTask(tenantId, {
      name: dto.name,
      description: dto.description,
      kind: dto.kind ?? 'GENERAL',
      status: dto.status ?? 'TODO',
      priority: dto.priority ?? 'MEDIUM',
      dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      estimatedHours: dto.estimatedHours,
      recurrenceRule: dto.recurrenceRule,
      tenant: { connect: { id: tenantId } },
      project: { connect: { id: dto.projectId } },
      assignee: dto.assigneeId ? { connect: { id: dto.assigneeId } } : undefined,
      parentTask: dto.parentTaskId ? { connect: { id: dto.parentTaskId } } : undefined,
      ...BaseAudit.createActors(user.id),
    });
    return this.enrichTask(created);
  }

  async updateTask(user: AuthenticatedUser, id: string, dto: UpdateTaskDto) {
    const previous = await this.getTask(user, id);
    if (dto.projectId) await this.get(user, dto.projectId);
    const updated = await this.repo.updateTask(this.tenantId(user), id, {
      name: dto.name,
      description: dto.description,
      status: dto.status,
      priority: dto.priority,
      kind: dto.kind,
      dueDate: dto.dueDate === null ? null : dto.dueDate ? new Date(dto.dueDate) : undefined,
      estimatedHours:
        dto.estimatedHours === null
          ? null
          : dto.estimatedHours !== undefined
            ? dto.estimatedHours
            : undefined,
      recurrenceRule:
        dto.recurrenceRule === null
          ? null
          : dto.recurrenceRule !== undefined
            ? dto.recurrenceRule
            : undefined,
      project: dto.projectId ? { connect: { id: dto.projectId } } : undefined,
      parentTask:
        dto.parentTaskId === null
          ? { disconnect: true }
          : dto.parentTaskId
            ? { connect: { id: dto.parentTaskId } }
            : undefined,
      assignee:
        dto.assigneeId === null
          ? { disconnect: true }
          : dto.assigneeId
            ? { connect: { id: dto.assigneeId } }
            : undefined,
      ...BaseAudit.updateActor(user.id),
    });
    if (dto.assigneeId && dto.assigneeId !== previous.assigneeId && dto.assigneeId !== user.id) {
      await this.notifications.notify({
        tenantId: this.tenantId(user),
        userId: dto.assigneeId,
        type: 'task.assigned',
        title: `Task assigned: ${updated.name}`,
        body: previous.project?.name ?? 'Project task',
        linkUrl: '/app/tasks',
        resource: 'task',
        resourceId: updated.id,
      });
    }
    return this.enrichTask(updated);
  }

  async submitTask(user: AuthenticatedUser, id: string, dto: SubmitTaskDto) {
    const task = await this.getTask(user, id);
    if (task.assigneeId && task.assigneeId !== user.id) {
      // Managers can still force-submit; assignees submit their own.
    }
    return this.repo.updateTask(this.tenantId(user), id, {
      status: 'IN_REVIEW',
      submittedAt: new Date(),
      submissionNote: dto.submissionNote,
      ...BaseAudit.updateActor(user.id),
    });
  }

  async completeTask(user: AuthenticatedUser, id: string) {
    const task = await this.getTask(user, id);
    const updated = await this.repo.updateTask(this.tenantId(user), id, {
      status: 'DONE',
      ...BaseAudit.updateActor(user.id),
    });

    // Recurring: spawn next occurrence when rule is present (simple daily/weekly offsets).
    if (task.recurrenceRule && task.dueDate) {
      const rule = String(task.recurrenceRule).toUpperCase();
      const nextDue = new Date(task.dueDate);
      if (rule.includes('WEEKLY') || rule === 'WEEKLY') nextDue.setDate(nextDue.getDate() + 7);
      else if (rule.includes('MONTHLY') || rule === 'MONTHLY')
        nextDue.setMonth(nextDue.getMonth() + 1);
      else nextDue.setDate(nextDue.getDate() + 1); // DAILY default
      await this.repo.createTask(this.tenantId(user), {
        name: task.name,
        description: task.description ?? undefined,
        kind: task.kind,
        status: 'TODO',
        priority: task.priority,
        dueDate: nextDue,
        estimatedHours: task.estimatedHours,
        recurrenceRule: task.recurrenceRule,
        tenant: { connect: { id: this.tenantId(user) } },
        project: { connect: { id: task.projectId } },
        assignee: task.assigneeId ? { connect: { id: task.assigneeId } } : undefined,
        parentTask: task.parentTaskId ? { connect: { id: task.parentTaskId } } : undefined,
        ...BaseAudit.createActors(user.id),
      });
    }

    return this.enrichTask(updated);
  }

  async deleteTasks(user: AuthenticatedUser, ids: string[]) {
    if (!ids.length) throw new BadRequestException('No task ids provided');
    return this.repo.softDeleteTasks(this.tenantId(user), ids, user.id);
  }

  async listDeliverables(user: AuthenticatedUser, query: DeliverableListQueryDto) {
    const tenantId = this.tenantId(user);
    const q = this.normalize(query);
    const scope = await this.deliveryScope(user);
    const { items, total } = await this.repo.listDeliverables(tenantId, {
      ...q,
      projectId: query.projectId,
      taskId: query.taskId,
      status: query.status,
      ...this.scopeListArgs(scope),
    });
    return BasePagination.toOffsetResult(sanitizeForClient(user, items), total, q.page, q.limit);
  }

  async getDeliverable(user: AuthenticatedUser, id: string) {
    const row = await this.repo.findDeliverable(this.tenantId(user), id);
    if (!row) {
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Deliverable not found' });
    }
    const projectId =
      (row as { projectId?: string }).projectId ??
      (row as { project?: { id?: string } }).project?.id;
    if (projectId) await this.assertProjectVisible(user, projectId);
    return sanitizeForClient(user, row);
  }

  async createDeliverable(user: AuthenticatedUser, dto: CreateDeliverableDto) {
    await this.get(user, dto.projectId);
    const tenantId = this.tenantId(user);
    return this.repo.createDeliverable(tenantId, {
      name: dto.name,
      description: dto.description,
      kind: dto.kind ?? 'DESIGN',
      assetUrl: dto.assetUrl,
      canvaUrl: dto.canvaUrl,
      copyText: dto.copyText,
      status: 'DRAFT',
      tenant: { connect: { id: tenantId } },
      project: { connect: { id: dto.projectId } },
      task: dto.taskId ? { connect: { id: dto.taskId } } : undefined,
      assignee: dto.assigneeId ? { connect: { id: dto.assigneeId } } : undefined,
      ...BaseAudit.createActors(user.id),
    });
  }

  async updateDeliverable(user: AuthenticatedUser, id: string, dto: UpdateDeliverableDto) {
    await this.getDeliverable(user, id);
    return this.repo.updateDeliverable(this.tenantId(user), id, {
      name: dto.name,
      description: dto.description,
      status: dto.status,
      kind: dto.kind,
      assetUrl: dto.assetUrl === null ? null : dto.assetUrl,
      canvaUrl: dto.canvaUrl === null ? null : dto.canvaUrl,
      copyText: dto.copyText === null ? null : dto.copyText,
      reviewNote: dto.reviewNote,
      assignee:
        dto.assigneeId === null
          ? { disconnect: true }
          : dto.assigneeId
            ? { connect: { id: dto.assigneeId } }
            : undefined,
      task:
        dto.taskId === null
          ? { disconnect: true }
          : dto.taskId
            ? { connect: { id: dto.taskId } }
            : undefined,
      ...BaseAudit.updateActor(user.id),
    });
  }

  async createLink(user: AuthenticatedUser, dto: CreateProjectLinkDto) {
    await this.get(user, dto.projectId);
    const tenantId = this.tenantId(user);
    return this.repo.createLink(tenantId, {
      title: dto.title,
      url: dto.url,
      type: dto.type ?? 'CANVA',
      notes: dto.notes,
      tenant: { connect: { id: tenantId } },
      project: { connect: { id: dto.projectId } },
      ...BaseAudit.createActors(user.id),
    });
  }

  async updateLink(user: AuthenticatedUser, id: string, dto: UpdateProjectLinkDto) {
    const tenantId = this.tenantId(user);
    return this.repo.updateLink(tenantId, id, {
      title: dto.title,
      url: dto.url,
      type: dto.type,
      notes: dto.notes === null ? null : dto.notes,
      ...BaseAudit.updateActor(user.id),
    });
  }

  async deleteLink(user: AuthenticatedUser, id: string) {
    await this.repo.softDeleteLink(this.tenantId(user), id);
    return { ok: true };
  }

  async createSocialPost(user: AuthenticatedUser, dto: CreateSocialPostDto) {
    await this.get(user, dto.projectId);
    const tenantId = this.tenantId(user);
    return this.repo.createSocialPost(tenantId, {
      title: dto.title,
      platform: dto.platform ?? 'INSTAGRAM',
      caption: dto.caption,
      copyText: dto.copyText,
      hashtags: dto.hashtags,
      campaign: dto.campaign,
      mediaUrl: dto.mediaUrl,
      canvaUrl: dto.canvaUrl,
      status: dto.status ?? (dto.scheduledAt ? 'SCHEDULED' : 'IDEA'),
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
      tenant: { connect: { id: tenantId } },
      project: { connect: { id: dto.projectId } },
      assignee: dto.assigneeId ? { connect: { id: dto.assigneeId } } : undefined,
      deliverable: dto.deliverableId ? { connect: { id: dto.deliverableId } } : undefined,
      ...BaseAudit.createActors(user.id),
    });
  }

  async updateSocialPost(user: AuthenticatedUser, id: string, dto: UpdateSocialPostDto) {
    const existing = await this.repo.findSocialPost(this.tenantId(user), id);
    if (!existing) {
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Social post not found' });
    }
    return this.repo.updateSocialPost(this.tenantId(user), id, {
      title: dto.title,
      platform: dto.platform,
      caption: dto.caption === null ? null : dto.caption,
      copyText: dto.copyText === null ? null : dto.copyText,
      hashtags: dto.hashtags === null ? null : dto.hashtags,
      campaign: dto.campaign === null ? null : dto.campaign,
      mediaUrl: dto.mediaUrl === null ? null : dto.mediaUrl,
      canvaUrl: dto.canvaUrl === null ? null : dto.canvaUrl,
      status: dto.status,
      scheduledAt:
        dto.scheduledAt === null ? null : dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
      publishedAt: dto.status === 'PUBLISHED' ? new Date() : undefined,
      assignee:
        dto.assigneeId === null
          ? { disconnect: true }
          : dto.assigneeId
            ? { connect: { id: dto.assigneeId } }
            : undefined,
      deliverable:
        dto.deliverableId === null
          ? { disconnect: true }
          : dto.deliverableId
            ? { connect: { id: dto.deliverableId } }
            : undefined,
      ...BaseAudit.updateActor(user.id),
    });
  }

  async deleteSocialPost(user: AuthenticatedUser, id: string) {
    await this.repo.softDeleteSocialPost(this.tenantId(user), id);
    return { ok: true };
  }

  async createAd(user: AuthenticatedUser, dto: CreateProjectAdDto) {
    await this.get(user, dto.projectId);
    const tenantId = this.tenantId(user);
    return this.repo.createAd(tenantId, {
      name: dto.name,
      platform: dto.platform ?? 'INSTAGRAM',
      objective: dto.objective,
      budget: dto.budget ?? 0,
      status: dto.status ?? 'DRAFT',
      startAt: dto.startAt ? new Date(dto.startAt) : undefined,
      endAt: dto.endAt ? new Date(dto.endAt) : undefined,
      creativeUrl: dto.creativeUrl,
      canvaUrl: dto.canvaUrl,
      copyText: dto.copyText,
      tenant: { connect: { id: tenantId } },
      project: { connect: { id: dto.projectId } },
      assignee: dto.assigneeId ? { connect: { id: dto.assigneeId } } : undefined,
      ...BaseAudit.createActors(user.id),
    });
  }

  async updateAd(user: AuthenticatedUser, id: string, dto: UpdateProjectAdDto) {
    const existing = await this.repo.findAd(this.tenantId(user), id);
    if (!existing) {
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Ad not found' });
    }
    return this.repo.updateAd(this.tenantId(user), id, {
      name: dto.name,
      platform: dto.platform,
      objective: dto.objective === null ? null : dto.objective,
      budget: dto.budget,
      status: dto.status,
      startAt: dto.startAt === null ? null : dto.startAt ? new Date(dto.startAt) : undefined,
      endAt: dto.endAt === null ? null : dto.endAt ? new Date(dto.endAt) : undefined,
      creativeUrl: dto.creativeUrl === null ? null : dto.creativeUrl,
      canvaUrl: dto.canvaUrl === null ? null : dto.canvaUrl,
      copyText: dto.copyText === null ? null : dto.copyText,
      assignee:
        dto.assigneeId === null
          ? { disconnect: true }
          : dto.assigneeId
            ? { connect: { id: dto.assigneeId } }
            : undefined,
      ...BaseAudit.updateActor(user.id),
    });
  }

  async deleteAd(user: AuthenticatedUser, id: string) {
    await this.repo.softDeleteAd(this.tenantId(user), id);
    return { ok: true };
  }

  async listDeliverableComments(user: AuthenticatedUser, deliverableId: string) {
    await this.getDeliverable(user, deliverableId);
    const comments = await this.repo.listComments(this.tenantId(user), { deliverableId });
    return sanitizeForClient(user, comments);
  }

  async listTaskComments(user: AuthenticatedUser, taskId: string) {
    await this.getTask(user, taskId);
    const comments = await this.repo.listComments(this.tenantId(user), { taskId });
    return sanitizeForClient(user, comments);
  }

  async postDeliverableComment(user: AuthenticatedUser, deliverableId: string, body: string) {
    const deliverable = await this.repo.findDeliverable(this.tenantId(user), deliverableId);
    if (!deliverable) {
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Deliverable not found' });
    }
    const trimmed = body.trim();
    if (!trimmed) throw new BadRequestException('Message cannot be empty');
    const tenantId = this.tenantId(user);
    const comment = await this.repo.createComment(tenantId, {
      projectId: deliverable.projectId,
      deliverableId,
      authorId: user.id,
      body: trimmed,
    });
    this.events.emitReviewMessage(tenantId, 'DELIVERABLE', deliverableId, comment);
    if (deliverable.assigneeId && deliverable.assigneeId !== user.id) {
      await this.notifications.notify({
        tenantId,
        userId: deliverable.assigneeId,
        type: 'comment.new',
        title: `New comment on ${deliverable.name}`,
        body: trimmed.slice(0, 180),
        linkUrl: '/app/deliverables',
        resource: 'deliverable',
        resourceId: deliverableId,
      });
    }
    return sanitizeForClient(user, comment);
  }

  async postTaskComment(user: AuthenticatedUser, taskId: string, body: string) {
    const task = await this.repo.findTask(this.tenantId(user), taskId);
    if (!task) {
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Task not found' });
    }
    const trimmed = body.trim();
    if (!trimmed) throw new BadRequestException('Message cannot be empty');
    const tenantId = this.tenantId(user);
    const comment = await this.repo.createComment(tenantId, {
      projectId: task.projectId,
      taskId,
      authorId: user.id,
      body: trimmed,
    });
    this.events.emitReviewMessage(tenantId, 'TASK', taskId, comment);
    if (task.assigneeId && task.assigneeId !== user.id) {
      await this.notifications.notify({
        tenantId,
        userId: task.assigneeId,
        type: 'comment.new',
        title: `New comment on ${task.name}`,
        body: trimmed.slice(0, 180),
        linkUrl: '/app/tasks',
        resource: 'task',
        resourceId: taskId,
      });
    }
    return sanitizeForClient(user, comment);
  }

  async attachDeliverableWork(user: AuthenticatedUser, id: string, dto: AttachDeliverableWorkDto) {
    await this.getDeliverable(user, id);
    return this.repo.updateDeliverable(this.tenantId(user), id, {
      ...(dto.assetUrl !== undefined ? { assetUrl: dto.assetUrl } : {}),
      ...(dto.canvaUrl !== undefined ? { canvaUrl: dto.canvaUrl } : {}),
      ...(dto.copyText !== undefined ? { copyText: dto.copyText } : {}),
      ...(dto.submissionNote !== undefined ? { submissionNote: dto.submissionNote } : {}),
      ...BaseAudit.updateActor(user.id),
    });
  }

  async submitDeliverable(user: AuthenticatedUser, id: string, dto: SubmitDeliverableDto) {
    await this.getDeliverable(user, id);
    if (dto.assetUrl !== undefined || dto.canvaUrl !== undefined || dto.copyText !== undefined) {
      await this.repo.updateDeliverable(this.tenantId(user), id, {
        ...(dto.assetUrl !== undefined ? { assetUrl: dto.assetUrl } : {}),
        ...(dto.canvaUrl !== undefined ? { canvaUrl: dto.canvaUrl } : {}),
        ...(dto.copyText !== undefined ? { copyText: dto.copyText } : {}),
        ...BaseAudit.updateActor(user.id),
      });
    }
    return this.approvals.submitDeliverable(user, id, dto.submissionNote);
  }

  async reviewDeliverable(
    user: AuthenticatedUser,
    id: string,
    status: 'APPROVED' | 'CHANGES_REQUESTED' | 'IN_REVIEW',
    reviewNote?: string,
  ) {
    await this.getDeliverable(user, id);
    if (status === 'IN_REVIEW') {
      return this.approvals.submitDeliverable(user, id, reviewNote);
    }
    if (status === 'CHANGES_REQUESTED') {
      return this.approvals.decideDeliverable(user, id, 'CHANGES_REQUESTED', reviewNote);
    }
    return this.approvals.decideDeliverable(user, id, 'APPROVED', reviewNote);
  }

  async deleteDeliverables(user: AuthenticatedUser, ids: string[]) {
    if (!ids.length) throw new BadRequestException('No deliverable ids provided');
    return this.repo.softDeleteDeliverables(this.tenantId(user), ids, user.id);
  }

  async bulkReassignTasks(user: AuthenticatedUser, ids: string[], assigneeId: string | null) {
    if (!ids.length) throw new BadRequestException('No task ids provided');
    const tenantId = this.tenantId(user);
    for (const id of ids) {
      const task = await this.repo.findTask(tenantId, id);
      await this.repo.updateTask(tenantId, id, {
        assignee: assigneeId ? { connect: { id: assigneeId } } : { disconnect: true },
        ...BaseAudit.updateActor(user.id),
      });
      if (assigneeId && task && assigneeId !== user.id) {
        await this.notifications.notify({
          tenantId,
          userId: assigneeId,
          type: 'task.assigned',
          title: `Task assigned: ${task.name}`,
          body: 'Bulk reassignment',
          linkUrl: '/app/tasks',
          resource: 'task',
          resourceId: id,
        });
      }
    }
    return { count: ids.length };
  }

  async bulkRescheduleTasks(user: AuthenticatedUser, ids: string[], dueDate: string) {
    if (!ids.length) throw new BadRequestException('No task ids provided');
    const tenantId = this.tenantId(user);
    for (const id of ids) {
      const task = await this.repo.findTask(tenantId, id);
      await this.repo.updateTask(tenantId, id, {
        dueDate: new Date(dueDate),
        ...BaseAudit.updateActor(user.id),
      });
      if (task?.assigneeId && task.assigneeId !== user.id) {
        await this.notifications.notify({
          tenantId,
          userId: task.assigneeId,
          type: 'task.deadline',
          title: `Deadline updated: ${task.name}`,
          body: new Date(dueDate).toLocaleString(),
          linkUrl: '/app/tasks',
          resource: 'task',
          resourceId: id,
        });
      }
    }
    return { count: ids.length };
  }

  async addChecklistItem(user: AuthenticatedUser, taskId: string, title: string) {
    await this.getTask(user, taskId);
    return this.repo.createChecklistItem(this.tenantId(user), taskId, title);
  }

  async toggleChecklistItem(user: AuthenticatedUser, itemId: string, done: boolean) {
    return this.repo.toggleChecklistItem(this.tenantId(user), itemId, done);
  }

  async deleteChecklistItem(user: AuthenticatedUser, itemId: string) {
    return this.repo.deleteChecklistItem(this.tenantId(user), itemId);
  }

  async addDependency(user: AuthenticatedUser, fromTaskId: string, toTaskId: string) {
    if (fromTaskId === toTaskId) {
      throw new BadRequestException('A task cannot depend on itself');
    }
    await this.getTask(user, fromTaskId);
    await this.getTask(user, toTaskId);
    return this.repo.createDependency(this.tenantId(user), fromTaskId, toTaskId);
  }

  async deleteDependency(user: AuthenticatedUser, id: string) {
    return this.repo.deleteDependency(this.tenantId(user), id);
  }

  async addTimeEntry(user: AuthenticatedUser, taskId: string, minutes: number, note?: string) {
    await this.getTask(user, taskId);
    if (!user.id) throw new BadRequestException('User required');
    if (!minutes || minutes <= 0) throw new BadRequestException('minutes must be > 0');
    return this.repo.createTimeEntry(this.tenantId(user), taskId, user.id, minutes, note);
  }

  async bulkMoveTasks(user: AuthenticatedUser, ids: string[], projectId: string) {
    if (!ids.length) throw new BadRequestException('No task ids provided');
    await this.get(user, projectId);
    const tenantId = this.tenantId(user);
    for (const id of ids) {
      await this.repo.updateTask(tenantId, id, {
        project: { connect: { id: projectId } },
        ...BaseAudit.updateActor(user.id),
      });
    }
    return { count: ids.length };
  }

  async bulkDuplicateTasks(user: AuthenticatedUser, ids: string[]) {
    if (!ids.length) throw new BadRequestException('No task ids provided');
    const created = [];
    for (const id of ids) {
      const clone = await this.repo.duplicateTask(this.tenantId(user), id, user.id);
      if (clone) created.push(this.enrichTask(clone));
    }
    return { count: created.length, items: created };
  }

  async bulkArchiveTasks(user: AuthenticatedUser, ids: string[], archived = true) {
    if (!ids.length) throw new BadRequestException('No task ids provided');
    return this.repo.archiveTasks(this.tenantId(user), ids, archived, user.id);
  }

  async addWatcher(
    user: AuthenticatedUser,
    taskId: string,
    targetUserId: string,
    kind: 'FOLLOWER' | 'WATCHER' = 'WATCHER',
  ) {
    await this.getTask(user, taskId);
    return this.repo.upsertWatcher(this.tenantId(user), taskId, targetUserId, kind);
  }

  async removeWatcher(
    user: AuthenticatedUser,
    taskId: string,
    targetUserId: string,
    kind?: 'FOLLOWER' | 'WATCHER',
  ) {
    await this.getTask(user, taskId);
    return this.repo.removeWatcher(this.tenantId(user), taskId, targetUserId, kind);
  }

  async addAttachment(
    user: AuthenticatedUser,
    taskId: string,
    dto: { fileName: string; fileUrl?: string; mimeType?: string; fileId?: string },
  ) {
    await this.getTask(user, taskId);
    return this.repo.createAttachment(this.tenantId(user), taskId, {
      ...dto,
      createdById: user.id,
    });
  }

  async deleteAttachment(user: AuthenticatedUser, id: string) {
    return this.repo.deleteAttachment(this.tenantId(user), id);
  }
}
