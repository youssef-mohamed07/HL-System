import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { NotificationsService } from '../../notifications/application/notifications.service';
import { isExternalClient } from '../../projects/application/client-privacy';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';

const CATEGORIES = ['BUG', 'REVISION', 'BILLING', 'URGENT', 'GENERAL'] as const;
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT', 'CRITICAL'] as const;
const STATUSES = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_ON_CLIENT',
  'RESOLVED',
  'CLOSED',
] as const;

type TicketStatus = (typeof STATUSES)[number];
type TicketPriority = (typeof PRIORITIES)[number];
type TicketCategory = (typeof CATEGORIES)[number];

const FLOW: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ['ASSIGNED', 'IN_PROGRESS', 'CLOSED'],
  ASSIGNED: ['IN_PROGRESS', 'WAITING_ON_CLIENT', 'OPEN', 'CLOSED'],
  IN_PROGRESS: ['WAITING_ON_CLIENT', 'RESOLVED', 'ASSIGNED', 'CLOSED'],
  WAITING_ON_CLIENT: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: ['OPEN'],
};

function slaHoursFor(priority: string, category?: string) {
  if (priority === 'CRITICAL' || priority === 'URGENT' || category === 'URGENT') return 4;
  if (priority === 'HIGH') return 24;
  if (priority === 'MEDIUM') return 48;
  return 72;
}

@Injectable()
export class TicketsService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationsService,
  ) {}

  private include() {
    return {
      client: { select: { id: true, name: true, accountManagerId: true } },
      assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
      project: { select: { id: true, name: true } },
      task: { select: { id: true, name: true, status: true } },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
    };
  }

  private async resolveClientId(tx: any, user: AuthenticatedUser, clientId?: string) {
    if (clientId) return clientId;
    if (!isExternalClient(user)) {
      throw new BadRequestException('clientId is required');
    }
    const email = user.email?.toLowerCase();
    const byEmail = email
      ? await tx.crmClient.findFirst({
          where: {
            tenantId: tenantIdOf(user),
            deletedAt: null,
            email: { equals: email, mode: 'insensitive' },
          },
          select: { id: true },
        })
      : null;
    const fromProject = await tx.projectMember.findFirst({
      where: { tenantId: tenantIdOf(user), userId: user.id!, deletedAt: null },
      select: { project: { select: { clientId: true } } },
    });
    const resolved = byEmail?.id ?? fromProject?.project?.clientId;
    if (!resolved) throw new BadRequestException('Unable to resolve client for ticket');
    return resolved as string;
  }

  private async clientScope(tx: any, user: AuthenticatedUser) {
    if (!isExternalClient(user)) return {};
    const clientId = await this.resolveClientId(tx, user, undefined).catch(() => null);
    return clientId ? { clientId } : { clientId: '__none__' };
  }

  private async recordEvent(
    tx: any,
    input: {
      tenantId: string;
      ticketId: string;
      actorId?: string;
      action: string;
      fromStatus?: string | null;
      toStatus?: string | null;
      note?: string;
      metadata?: object;
    },
  ) {
    await tx.ticketEvent.create({
      data: {
        tenantId: input.tenantId,
        ticketId: input.ticketId,
        actorId: input.actorId,
        action: input.action,
        fromStatus: input.fromStatus,
        toStatus: input.toStatus,
        note: input.note,
        metadata: input.metadata ?? {},
      },
    });
    await tx.auditLog.create({
      data: {
        tenantId: input.tenantId,
        actorType: 'TENANT_USER',
        actorUserId: input.actorId,
        action: `ticket.${input.action}`,
        resource: 'ticket',
        resourceId: input.ticketId,
        metadata: {
          fromStatus: input.fromStatus,
          toStatus: input.toStatus,
          note: input.note,
          ...(input.metadata ?? {}),
        },
      },
    });
  }

  meta() {
    return {
      categories: CATEGORIES.map((key) => ({ key, label: key.replaceAll('_', ' ') })),
      priorities: PRIORITIES.map((key) => ({
        key,
        label:
          key === 'URGENT' || key === 'CRITICAL'
            ? key === 'CRITICAL'
              ? 'Critical'
              : 'Urgent'
            : key.charAt(0) + key.slice(1).toLowerCase(),
      })),
      statuses: STATUSES.map((key) => ({
        key,
        label:
          key === 'IN_PROGRESS'
            ? 'Working'
            : key === 'WAITING_ON_CLIENT'
              ? 'Waiting Client'
              : key.charAt(0) + key.slice(1).toLowerCase().replaceAll('_', ' '),
      })),
      flow: STATUSES,
      slaHours: {
        CRITICAL: 4,
        URGENT: 4,
        HIGH: 24,
        MEDIUM: 48,
        LOW: 72,
      },
    };
  }

  list(
    user: AuthenticatedUser,
    opts: {
      status?: string;
      priority?: string;
      category?: string;
      assigneeId?: string;
      overdue?: boolean;
    } = {},
  ) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scope = await this.clientScope(tx, user);
      return tx.supportTicket.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...scope,
          ...(opts.status ? { status: opts.status as any } : {}),
          ...(opts.priority ? { priority: opts.priority as any } : {}),
          ...(opts.category ? { category: opts.category as any } : {}),
          ...(opts.assigneeId ? { assigneeId: opts.assigneeId } : {}),
          ...(opts.overdue
            ? {
                slaDueAt: { lt: new Date() },
                status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_ON_CLIENT'] },
              }
            : {}),
        },
        include: this.include(),
        orderBy: [{ priority: 'desc' }, { slaDueAt: 'asc' }, { createdAt: 'desc' }],
        take: 200,
      });
    });
  }

  get(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scope = await this.clientScope(tx, user);
      const ticket = await tx.supportTicket.findFirst({
        where: { id, tenantId, deletedAt: null, ...scope },
        include: {
          ...this.include(),
          events: {
            include: {
              actor: { select: { id: true, firstName: true, lastName: true, email: true } },
            },
            orderBy: { createdAt: 'asc' },
            take: 100,
          },
        },
      });
      if (!ticket) throw new NotFoundException('Ticket not found');
      return ticket;
    });
  }

  create(
    user: AuthenticatedUser,
    dto: {
      clientId?: string;
      subject: string;
      description?: string;
      category?: TicketCategory;
      priority?: TicketPriority;
      projectId?: string;
      assigneeId?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    const category = (dto.category ?? 'GENERAL') as TicketCategory;
    const priority = (dto.priority ??
      (category === 'URGENT' ? 'URGENT' : 'MEDIUM')) as TicketPriority;
    if (!CATEGORIES.includes(category)) throw new BadRequestException('Invalid category');
    if (!PRIORITIES.includes(priority)) throw new BadRequestException('Invalid priority');

    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const clientId = await this.resolveClientId(tx, user, dto.clientId);
      const status: TicketStatus = dto.assigneeId ? 'ASSIGNED' : 'OPEN';
      const ticket = await tx.supportTicket.create({
        data: {
          tenantId,
          clientId,
          projectId: dto.projectId,
          subject: dto.subject,
          description: dto.description,
          category,
          priority,
          status,
          assigneeId: dto.assigneeId,
          assignedAt: dto.assigneeId ? new Date() : undefined,
          slaDueAt: new Date(Date.now() + slaHoursFor(priority, category) * 3600000),
          createdById: actorId,
          updatedById: actorId,
        },
        include: this.include(),
      });
      await this.recordEvent(tx, {
        tenantId,
        ticketId: ticket.id,
        actorId,
        action: 'created',
        toStatus: status,
        metadata: { category, priority },
      });
      if (dto.assigneeId) {
        await this.notifications.notify({
          tenantId,
          userId: dto.assigneeId,
          type: 'ticket.assigned',
          title: 'Ticket assigned to you',
          body: ticket.subject,
          linkUrl: '/app/support',
          resource: 'ticket',
          resourceId: ticket.id,
        });
      }
      return ticket;
    });
  }

  async assign(user: AuthenticatedUser, id: string, assigneeId: string) {
    if (isExternalClient(user)) throw new ForbiddenException('Clients cannot assign tickets');
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const existing = await tx.supportTicket.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Ticket not found');
      const ticket = await tx.supportTicket.update({
        where: { id },
        data: {
          assigneeId,
          status: existing.status === 'OPEN' ? 'ASSIGNED' : existing.status,
          assignedAt: existing.assignedAt ?? new Date(),
          firstResponseAt: existing.firstResponseAt ?? new Date(),
          updatedById: actorId,
        },
        include: this.include(),
      });
      await this.recordEvent(tx, {
        tenantId,
        ticketId: id,
        actorId,
        action: 'assigned',
        fromStatus: existing.status,
        toStatus: ticket.status,
        metadata: { assigneeId },
      });
      await this.notifications.notify({
        tenantId,
        userId: assigneeId,
        type: 'ticket.assigned',
        title: 'Ticket assigned to you',
        body: ticket.subject,
        linkUrl: '/app/support',
        resource: 'ticket',
        resourceId: ticket.id,
      });
      return ticket;
    });
  }

  async escalate(user: AuthenticatedUser, id: string, note?: string) {
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const ticket = await tx.supportTicket.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { client: true },
      });
      if (!ticket) throw new NotFoundException('Ticket not found');
      const updated = await tx.supportTicket.update({
        where: { id },
        data: {
          escalatedAt: new Date(),
          priority: 'CRITICAL',
          slaDueAt: new Date(Date.now() + 4 * 3600000),
          updatedById: actorId,
        },
        include: this.include(),
      });
      await this.recordEvent(tx, {
        tenantId,
        ticketId: id,
        actorId,
        action: 'escalated',
        fromStatus: ticket.status,
        toStatus: ticket.status,
        note,
        metadata: { priority: 'CRITICAL' },
      });
      if (ticket.client.accountManagerId) {
        await this.notifications.notify({
          tenantId,
          userId: ticket.client.accountManagerId,
          type: 'ticket.escalated',
          title: 'Ticket escalated',
          body: ticket.subject,
          linkUrl: '/app/support',
          resource: 'ticket',
          resourceId: ticket.id,
        });
      }
      return updated;
    });
  }

  async convertToTask(user: AuthenticatedUser, id: string, projectId: string) {
    if (isExternalClient(user)) throw new ForbiddenException('Clients cannot convert tickets');
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const ticket = await tx.supportTicket.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!ticket) throw new NotFoundException('Ticket not found');
      const project = await tx.project.findFirst({
        where: { id: projectId, tenantId, deletedAt: null },
      });
      if (!project) throw new NotFoundException('Project not found');

      const task = await tx.task.create({
        data: {
          tenantId,
          projectId,
          name: `Ticket: ${ticket.subject}`,
          description: ticket.description,
          kind: ticket.category === 'BUG' ? 'GENERAL' : 'GENERAL',
          status: 'TODO',
          priority:
            ticket.priority === 'CRITICAL' || ticket.priority === 'URGENT'
              ? 'URGENT'
              : ticket.priority === 'HIGH'
                ? 'HIGH'
                : 'MEDIUM',
          assigneeId: ticket.assigneeId,
          createdById: actorId,
          updatedById: actorId,
        },
      });
      const updated = await tx.supportTicket.update({
        where: { id },
        data: {
          taskId: task.id,
          projectId,
          status:
            ticket.status === 'OPEN' || ticket.status === 'ASSIGNED'
              ? 'IN_PROGRESS'
              : ticket.status,
          firstResponseAt: ticket.firstResponseAt ?? new Date(),
          updatedById: actorId,
        },
        include: this.include(),
      });
      await this.recordEvent(tx, {
        tenantId,
        ticketId: id,
        actorId,
        action: 'converted_to_task',
        fromStatus: ticket.status,
        toStatus: updated.status,
        metadata: { taskId: task.id, projectId },
      });
      return { ticket: updated, task };
    });
  }

  async updateStatus(user: AuthenticatedUser, id: string, status: string, note?: string) {
    if (!(STATUSES as readonly string[]).includes(status)) {
      throw new BadRequestException('Invalid status');
    }
    const next = status as TicketStatus;
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scope = await this.clientScope(tx, user);
      const existing = await tx.supportTicket.findFirst({
        where: { id, tenantId, deletedAt: null, ...scope },
      });
      if (!existing) throw new NotFoundException('Ticket not found');

      if (isExternalClient(user)) {
        const allowed = ['WAITING_ON_CLIENT', 'OPEN', 'CLOSED'];
        // clients can reply into working by leaving waiting, or close their own resolved tickets
        if (
          !['WAITING_ON_CLIENT', 'RESOLVED', 'CLOSED'].includes(existing.status) &&
          next !== 'WAITING_ON_CLIENT'
        ) {
          throw new ForbiddenException('Clients can only update waiting/resolved tickets');
        }
        if (existing.status === 'WAITING_ON_CLIENT' && !['IN_PROGRESS', 'CLOSED'].includes(next)) {
          throw new ForbiddenException('Invalid client transition');
        }
        if (existing.status === 'RESOLVED' && next !== 'CLOSED' && next !== 'IN_PROGRESS') {
          throw new ForbiddenException('Invalid client transition');
        }
        void allowed;
      } else {
        const allowed = FLOW[existing.status as TicketStatus] ?? [];
        if (existing.status !== next && !allowed.includes(next)) {
          throw new BadRequestException(`Cannot move from ${existing.status} to ${next}`);
        }
      }

      const ticket = await tx.supportTicket.update({
        where: { id },
        data: {
          status: next,
          updatedById: actorId,
          firstResponseAt: existing.firstResponseAt ?? new Date(),
          ...(next === 'RESOLVED' ? { resolvedAt: new Date() } : {}),
          ...(next === 'CLOSED'
            ? { closedAt: new Date(), resolvedAt: existing.resolvedAt ?? new Date() }
            : {}),
          ...(next === 'IN_PROGRESS' && existing.status === 'ASSIGNED' ? {} : {}),
        },
        include: this.include(),
      });
      await this.recordEvent(tx, {
        tenantId,
        ticketId: id,
        actorId,
        action: 'status_changed',
        fromStatus: existing.status,
        toStatus: next,
        note,
      });
      if (ticket.assigneeId && ticket.assigneeId !== actorId) {
        await this.notifications.notify({
          tenantId,
          userId: ticket.assigneeId,
          type: 'ticket.status',
          title: `Ticket → ${next.replaceAll('_', ' ')}`,
          body: ticket.subject,
          linkUrl: '/app/support',
          resource: 'ticket',
          resourceId: ticket.id,
        });
      }
      return ticket;
    });
  }

  async escalateOverdue(user: AuthenticatedUser) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const overdue = await tx.supportTicket.findMany({
        where: {
          tenantId,
          deletedAt: null,
          escalatedAt: null,
          slaDueAt: { lt: new Date() },
          status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_ON_CLIENT'] },
        },
        include: { client: true },
        take: 50,
      });
      for (const ticket of overdue) {
        await tx.supportTicket.update({
          where: { id: ticket.id },
          data: { escalatedAt: new Date(), priority: 'CRITICAL' },
        });
        await this.recordEvent(tx, {
          tenantId,
          ticketId: ticket.id,
          actorId: userIdOf(user),
          action: 'sla_breach',
          fromStatus: ticket.status,
          toStatus: ticket.status,
          metadata: { auto: true },
        });
        if (ticket.client.accountManagerId) {
          await this.notifications.notify({
            tenantId,
            userId: ticket.client.accountManagerId,
            type: 'ticket.sla_breach',
            title: 'Ticket breached SLA',
            body: ticket.subject,
            linkUrl: '/app/support',
            resource: 'ticket',
            resourceId: ticket.id,
          });
        }
      }
      return { escalated: overdue.length };
    });
  }
}
