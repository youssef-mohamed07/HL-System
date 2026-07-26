import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Permissions, SystemRoles, hasPermission, type AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { isExternalClient, sanitizeForClient } from '../../projects/application/client-privacy';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';
import type {
  CalendarListQueryDto,
  CalendarView,
  CreateCalendarEventDto,
  CreateLeaveDto,
  UpdateCalendarEventDto,
} from '../presentation/dto/calendar.dto';

export type UnifiedCalendarEvent = {
  id: string;
  type: string;
  title: string;
  description?: string | null;
  startsAt: Date | string | null;
  endsAt: Date | string | null;
  allDay: boolean;
  sourceType: string | null;
  sourceId: string | null;
  ownerId?: string | null;
  clientId?: string | null;
  projectId?: string | null;
  teamId?: string | null;
  externalId?: string | null;
  externalProvider?: string | null;
  meta?: Record<string, unknown>;
  conflictIds?: string[];
};

type CapacityMember = {
  userId: string;
  name: string;
  taskCount: number;
  meetingCount: number;
  leaveDays: number;
  available: boolean;
  loadScore: number;
};

@Injectable()
export class CalendarService {
  constructor(private readonly tenantContext: TenantContextService) {}

  private resolveView(user: AuthenticatedUser, opts: CalendarListQueryDto): CalendarView {
    if (isExternalClient(user)) return 'milestones';

    const raw =
      opts.view ||
      (opts.scope === 'personal' ? 'personal' : opts.scope === 'team' ? 'team' : undefined);
    if (raw === 'personal' || raw === 'team' || raw === 'project' || raw === 'milestones') {
      return raw;
    }

    // Managers / leads default to team; talent defaults to personal.
    if (
      hasPermission(user.permissions, Permissions.LEAVE_APPROVE) ||
      hasPermission(user.permissions, Permissions.TEAM_READ)
    ) {
      return 'team';
    }
    return 'personal';
  }

  private canViewTeam(user: AuthenticatedUser): boolean {
    if (isExternalClient(user)) return false;
    return (
      hasPermission(user.permissions, Permissions.LEAVE_APPROVE) ||
      hasPermission(user.permissions, Permissions.TEAM_READ) ||
      hasPermission(user.permissions, Permissions.USER_READ)
    );
  }

  private parseTypes(types?: string): Set<string> | null {
    if (!types?.trim()) return null;
    return new Set(
      types
        .split(',')
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean),
    );
  }

  async list(user: AuthenticatedUser, opts: CalendarListQueryDto) {
    const tenantId = tenantIdOf(user);
    const userId = user.id;
    const view = this.resolveView(user, opts);
    const from = opts.from ? new Date(opts.from) : new Date(Date.now() - 7 * 86400000);
    const to = opts.to ? new Date(opts.to) : new Date(Date.now() + 45 * 86400000);
    const typeFilter = this.parseTypes(opts.types);

    if ((view === 'team' || opts.teamId) && !this.canViewTeam(user) && !isExternalClient(user)) {
      // Talent may only request personal / project / milestones.
      if (view === 'team') {
        throw new ForbiddenException('Team calendar requires manager access');
      }
    }

    const result = await this.tenantContext.runWithContext(
      { tenantId, isPlatformAdmin: false },
      async (tx) => {
        // When a specific team is selected, limit to that roster.
        // Org-wide "team" view includes all active users (managers see full capacity).
        const teamMemberIds = new Set<string>();
        let restrictToTeamRoster = false;
        if (opts.teamId) {
          restrictToTeamRoster = true;
          const memberships = await tx.teamMember.findMany({
            where: {
              tenantId,
              deletedAt: null,
              status: 'ACTIVE',
              teamId: opts.teamId,
            },
            select: { userId: true },
          });
          for (const m of memberships) teamMemberIds.add(m.userId);
          if (userId) teamMemberIds.add(userId);
        } else if (view === 'team' && this.canViewTeam(user)) {
          const users = await tx.user.findMany({
            where: { tenantId, isActive: true },
            select: { id: true },
            take: 500,
          });
          for (const u of users) teamMemberIds.add(u.id);
        }

        const personalUserId =
          view === 'personal'
            ? opts.userId && this.canViewTeam(user)
              ? opts.userId
              : userId
            : null;

        const projectFilter = opts.projectId || (view === 'project' ? opts.projectId : undefined);

        // ---- Stored events ----
        const stored = await tx.calendarEvent.findMany({
          where: {
            tenantId,
            deletedAt: null,
            startsAt: { gte: from, lte: to },
            ...(opts.clientId ? { clientId: opts.clientId } : {}),
            ...(projectFilter ? { projectId: projectFilter } : {}),
            ...(opts.teamId ? { teamId: opts.teamId } : {}),
            ...(view === 'personal' && personalUserId ? { ownerId: personalUserId } : {}),
            ...(view === 'milestones' ? { type: { in: ['MILESTONE', 'DEADLINE'] } } : {}),
          },
          orderBy: { startsAt: 'asc' },
          take: 500,
        });

        const projected: UnifiedCalendarEvent[] = [];

        // ---- Milestones / deadlines from projects ----
        if (view === 'milestones' || view === 'project' || view === 'team' || view === 'personal') {
          const projects = await tx.project.findMany({
            where: {
              tenantId,
              deletedAt: null,
              dueDate: { gte: from, lte: to },
              ...(opts.clientId ? { clientId: opts.clientId } : {}),
              ...(projectFilter ? { id: projectFilter } : {}),
              ...(view === 'personal' && personalUserId
                ? {
                    OR: [
                      { ownerId: personalUserId },
                      { members: { some: { userId: personalUserId, deletedAt: null } } },
                    ],
                  }
                : {}),
            },
            select: {
              id: true,
              name: true,
              clientId: true,
              teamId: true,
              dueDate: true,
              status: true,
              client: { select: { id: true, name: true } },
            },
            take: 200,
          });

          for (const p of projects) {
            if (!p.dueDate) continue;
            projected.push({
              id: `deadline:project:${p.id}`,
              type: 'DEADLINE',
              title: `Deadline: ${p.name}`,
              description: null,
              startsAt: p.dueDate,
              endsAt: p.dueDate,
              allDay: true,
              sourceType: 'PROJECT',
              sourceId: p.id,
              clientId: p.clientId,
              projectId: p.id,
              teamId: p.teamId,
              meta: { project: p, client: p.client, status: p.status },
            });
            projected.push({
              id: `milestone:project:${p.id}`,
              type: 'MILESTONE',
              title: `Milestone: ${p.name}`,
              description: null,
              startsAt: p.dueDate,
              endsAt: p.dueDate,
              allDay: true,
              sourceType: 'PROJECT',
              sourceId: p.id,
              clientId: p.clientId,
              projectId: p.id,
              teamId: p.teamId,
              meta: { project: p, client: p.client, status: p.status },
            });
          }
        }

        // Clients only see milestones / deadlines / client-facing stored events.
        if (view === 'milestones' && isExternalClient(user)) {
          const events: UnifiedCalendarEvent[] = [
            ...stored.map((e) => this.mapStored(e)),
            ...projected.filter((e) => e.type === 'MILESTONE' || e.type === 'DEADLINE'),
          ];
          const filtered = typeFilter ? events.filter((e) => typeFilter.has(e.type)) : events;
          const withConflicts = this.annotateConflicts(filtered);
          return {
            view,
            from,
            to,
            events: withConflicts.sort(
              (a, b) => new Date(a.startsAt ?? 0).getTime() - new Date(b.startsAt ?? 0).getTime(),
            ),
            capacity: null,
            integrations: {
              googleCalendar: 'ready',
              outlookCalendar: 'ready',
            },
          };
        }

        // ---- Tasks ----
        if (view !== 'milestones') {
          const tasks = await tx.task.findMany({
            where: {
              tenantId,
              deletedAt: null,
              dueDate: { gte: from, lte: to },
              ...(projectFilter ? { projectId: projectFilter } : {}),
              ...(opts.clientId ? { project: { clientId: opts.clientId } } : {}),
              ...(view === 'personal' && personalUserId ? { assigneeId: personalUserId } : {}),
              ...(restrictToTeamRoster && teamMemberIds.size
                ? { assigneeId: { in: [...teamMemberIds] } }
                : {}),
              ...(opts.userId && this.canViewTeam(user) ? { assigneeId: opts.userId } : {}),
            },
            include: {
              project: { select: { id: true, name: true, clientId: true, teamId: true } },
              assignee: { select: { id: true, firstName: true, lastName: true } },
            },
            take: 300,
          });

          for (const t of tasks) {
            projected.push({
              id: `task:${t.id}`,
              type: 'TASK_DUE',
              title: t.name,
              description: t.description,
              startsAt: t.dueDate,
              endsAt: t.dueDate,
              allDay: true,
              sourceType: 'TASK',
              sourceId: t.id,
              ownerId: t.assigneeId,
              clientId: t.project.clientId,
              projectId: t.projectId,
              teamId: t.project.teamId,
              meta: {
                project: t.project,
                assignee: t.assignee,
                status: t.status,
                priority: t.priority,
              },
            });
          }
        }

        // ---- Deliverables (via linked task due date, else project due) ----
        if (view !== 'milestones') {
          const deliverables = await tx.deliverable.findMany({
            where: {
              tenantId,
              deletedAt: null,
              ...(projectFilter ? { projectId: projectFilter } : {}),
              ...(opts.clientId ? { project: { clientId: opts.clientId } } : {}),
              ...(view === 'personal' && personalUserId ? { assigneeId: personalUserId } : {}),
              ...(restrictToTeamRoster && teamMemberIds.size
                ? { assigneeId: { in: [...teamMemberIds] } }
                : {}),
            },
            include: {
              project: {
                select: { id: true, name: true, clientId: true, teamId: true, dueDate: true },
              },
              task: { select: { id: true, name: true, dueDate: true } },
              assignee: { select: { id: true, firstName: true, lastName: true } },
            },
            take: 300,
          });

          for (const d of deliverables) {
            const when = d.task?.dueDate ?? d.project.dueDate;
            if (!when || when < from || when > to) continue;
            projected.push({
              id: `deliverable:${d.id}`,
              type: 'DELIVERABLE',
              title: d.name,
              description: d.description,
              startsAt: when,
              endsAt: when,
              allDay: true,
              sourceType: 'DELIVERABLE',
              sourceId: d.id,
              ownerId: d.assigneeId,
              clientId: d.project.clientId,
              projectId: d.projectId,
              teamId: d.project.teamId,
              meta: {
                project: d.project,
                task: d.task,
                assignee: d.assignee,
                status: d.status,
                kind: d.kind,
              },
            });
          }
        }

        // ---- Meetings (fallback when no CRM_MEETING calendar rows were synced yet) ----
        if (view !== 'milestones') {
          const syncedMeetingIds = new Set(
            (
              await tx.calendarEvent.findMany({
                where: {
                  tenantId,
                  deletedAt: null,
                  sourceType: 'CRM_MEETING',
                  startsAt: { gte: from, lte: to },
                },
                select: { sourceId: true },
              })
            )
              .map((e) => e.sourceId)
              .filter(Boolean) as string[],
          );

          const meetings = await tx.crmMeeting.findMany({
            where: {
              tenantId,
              deletedAt: null,
              startsAt: { gte: from, lte: to },
              ...(syncedMeetingIds.size ? { id: { notIn: [...syncedMeetingIds] } } : {}),
              ...(opts.clientId ? { clientId: opts.clientId } : {}),
              ...(projectFilter ? { projectId: projectFilter } : {}),
              ...(view === 'personal' && personalUserId
                ? {
                    OR: [
                      { createdById: personalUserId },
                      { attendees: { some: { userId: personalUserId } } },
                    ],
                  }
                : {}),
            },
            include: {
              client: { select: { id: true, name: true } },
              attendees: true,
              project: { select: { id: true, name: true, teamId: true } },
            },
            take: 300,
          });

          for (const m of meetings) {
            projected.push({
              id: `meeting:${m.id}`,
              type: 'MEETING',
              title: m.title,
              description: m.notes,
              startsAt: m.startsAt,
              endsAt: new Date(m.startsAt.getTime() + m.durationMin * 60000),
              allDay: false,
              sourceType: 'MEETING',
              sourceId: m.id,
              clientId: m.clientId,
              projectId: m.projectId,
              teamId: m.project?.teamId ?? null,
              meta: {
                client: m.client,
                conferenceUrl: m.conferenceUrl,
                notes: m.notes,
                outcome: m.outcome,
                attendees: m.attendees,
              },
            });
          }
        }

        // ---- Content / social posts ----
        if (view !== 'milestones') {
          const posts = await tx.socialPost.findMany({
            where: {
              tenantId,
              deletedAt: null,
              scheduledAt: { gte: from, lte: to },
              ...(opts.clientId ? { project: { clientId: opts.clientId } } : {}),
              ...(projectFilter ? { projectId: projectFilter } : {}),
              ...(view === 'personal' && personalUserId ? { assigneeId: personalUserId } : {}),
            },
            include: {
              project: { select: { id: true, name: true, clientId: true, teamId: true } },
            },
            take: 300,
          });

          for (const p of posts) {
            if (!p.scheduledAt) continue;
            projected.push({
              id: `content:${p.id}`,
              type: 'CONTENT',
              title: p.title,
              description: p.caption,
              startsAt: p.scheduledAt,
              endsAt: p.scheduledAt,
              allDay: false,
              sourceType: 'SOCIAL_POST',
              sourceId: p.id,
              ownerId: p.assigneeId,
              clientId: p.project.clientId,
              projectId: p.projectId,
              teamId: p.project.teamId,
              meta: { platform: p.platform, status: p.status, project: p.project },
            });
          }
        }

        // ---- Leave ----
        if (view !== 'milestones') {
          const leave = await tx.leaveRequest.findMany({
            where: {
              tenantId,
              deletedAt: null,
              status: { in: ['PENDING', 'APPROVED'] },
              startsAt: { lte: to },
              endsAt: { gte: from },
              ...(view === 'personal' && personalUserId ? { userId: personalUserId } : {}),
              ...(restrictToTeamRoster && teamMemberIds.size
                ? { userId: { in: [...teamMemberIds] } }
                : {}),
              ...(opts.userId && this.canViewTeam(user) ? { userId: opts.userId } : {}),
            },
            include: { user: { select: { id: true, firstName: true, lastName: true } } },
            take: 200,
          });

          for (const l of leave) {
            projected.push({
              id: `leave:${l.id}`,
              type: 'LEAVE',
              title: `Leave: ${l.user.firstName} ${l.user.lastName}`,
              description: l.reason,
              startsAt: l.startsAt,
              endsAt: l.endsAt,
              allDay: true,
              sourceType: 'LEAVE',
              sourceId: l.id,
              ownerId: l.userId,
              meta: { status: l.status, reason: l.reason, user: l.user },
            });
          }
        }

        // Dedupe per-invitee CRM_MEETING copies on team/project/client views (keep one per meeting).
        const storedMapped = stored.map((e) => this.mapStored(e));
        const seenMeetingSources = new Set<string>();
        const storedDeduped =
          view === 'personal'
            ? storedMapped
            : storedMapped.filter((e) => {
                if (e.sourceType === 'CRM_MEETING' && e.sourceId) {
                  if (seenMeetingSources.has(e.sourceId)) return false;
                  seenMeetingSources.add(e.sourceId);
                }
                return true;
              });

        let events: UnifiedCalendarEvent[] = [...storedDeduped, ...projected];

        if (typeFilter) {
          events = events.filter((e) => typeFilter.has(e.type));
        }

        // Deduplicate project deadline + milestone pairs when filtering milestones-only UI isn't active
        if (view !== 'milestones') {
          events = events.filter(
            (e) => e.id !== `milestone:project:${e.sourceId}` || e.type !== 'MILESTONE',
          );
        }

        events = this.annotateConflicts(events).sort(
          (a, b) => new Date(a.startsAt ?? 0).getTime() - new Date(b.startsAt ?? 0).getTime(),
        );

        let capacity: { members: CapacityMember[]; summary: Record<string, number> } | null = null;
        if (view === 'team' && this.canViewTeam(user)) {
          const roster =
            teamMemberIds.size > 0
              ? teamMemberIds
              : new Set(
                  (
                    await tx.user.findMany({
                      where: { tenantId, isActive: true },
                      select: { id: true },
                      take: 500,
                    })
                  ).map((u) => u.id),
                );
          capacity = await this.buildCapacity(tx, tenantId, from, to, opts.teamId, roster);
        }

        return {
          view,
          from,
          to,
          events,
          capacity,
          integrations: {
            googleCalendar: 'ready',
            outlookCalendar: 'ready',
          },
        };
      },
    );

    return sanitizeForClient(user, result);
  }

  private mapStored(e: {
    id: string;
    type: string;
    title: string;
    description?: string | null;
    startsAt: Date;
    endsAt: Date | null;
    allDay: boolean;
    sourceType: string | null;
    sourceId: string | null;
    ownerId: string | null;
    clientId: string | null;
    projectId?: string | null;
    teamId?: string | null;
    externalId: string | null;
    externalProvider?: string | null;
    metadata: unknown;
  }): UnifiedCalendarEvent {
    return {
      id: e.id,
      type: e.type,
      title: e.title,
      description: e.description ?? null,
      startsAt: e.startsAt,
      endsAt: e.endsAt,
      allDay: e.allDay,
      sourceType: e.sourceType,
      sourceId: e.sourceId,
      ownerId: e.ownerId,
      clientId: e.clientId,
      projectId: e.projectId ?? null,
      teamId: e.teamId ?? null,
      externalId: e.externalId,
      externalProvider: e.externalProvider ?? null,
      meta: (e.metadata as Record<string, unknown>) ?? {},
    };
  }

  private annotateConflicts(events: UnifiedCalendarEvent[]): UnifiedCalendarEvent[] {
    const timed = events.filter((e) => !e.allDay && e.startsAt && e.endsAt);
    const conflictMap = new Map<string, string[]>();

    for (let i = 0; i < timed.length; i++) {
      const a = timed[i]!;
      const aStart = new Date(a.startsAt!).getTime();
      const aEnd = new Date(a.endsAt!).getTime();
      for (let j = i + 1; j < timed.length; j++) {
        const b = timed[j]!;
        // Same owner / overlapping people is a conflict signal for managers.
        const sameOwner = a.ownerId && b.ownerId && a.ownerId === b.ownerId;
        const bothMeetings = a.type === 'MEETING' && b.type === 'MEETING';
        if (!sameOwner && !bothMeetings) continue;
        const bStart = new Date(b.startsAt!).getTime();
        const bEnd = new Date(b.endsAt!).getTime();
        if (aStart < bEnd && bStart < aEnd) {
          const aList = conflictMap.get(a.id) ?? [];
          const bList = conflictMap.get(b.id) ?? [];
          aList.push(b.id);
          bList.push(a.id);
          conflictMap.set(a.id, aList);
          conflictMap.set(b.id, bList);
        }
      }
    }

    // Leave vs meetings for same owner
    const leave = events.filter((e) => e.type === 'LEAVE' && e.ownerId);
    const meetings = events.filter((e) => e.type === 'MEETING');
    for (const l of leave) {
      const lStart = new Date(l.startsAt!).getTime();
      const lEnd = new Date(l.endsAt ?? l.startsAt!).getTime() + 86400000;
      for (const m of meetings) {
        const ownerMatch =
          m.ownerId === l.ownerId ||
          (Array.isArray(m.meta?.attendees) &&
            (m.meta!.attendees as { userId?: string }[]).some((a) => a.userId === l.ownerId));
        if (!ownerMatch) continue;
        const mStart = new Date(m.startsAt!).getTime();
        const mEnd = new Date(m.endsAt ?? m.startsAt!).getTime();
        if (mStart < lEnd && lStart < mEnd) {
          const aList = conflictMap.get(l.id) ?? [];
          const bList = conflictMap.get(m.id) ?? [];
          aList.push(m.id);
          bList.push(l.id);
          conflictMap.set(l.id, aList);
          conflictMap.set(m.id, bList);
        }
      }
    }

    return events.map((e) => ({
      ...e,
      conflictIds: conflictMap.get(e.id) ?? [],
    }));
  }

  private async buildCapacity(
    tx: {
      teamMember: { findMany: Function };
      task: { findMany: Function };
      crmMeeting: { findMany: Function };
      leaveRequest: { findMany: Function };
      user: { findMany: Function };
    },
    tenantId: string,
    from: Date,
    to: Date,
    teamId: string | undefined,
    teamMemberIds: Set<string>,
  ) {
    let userIds = [...teamMemberIds];
    if (!userIds.length) {
      const memberships = await tx.teamMember.findMany({
        where: {
          tenantId,
          deletedAt: null,
          status: 'ACTIVE',
          ...(teamId ? { teamId } : {}),
        },
        select: { userId: true },
      });
      userIds = memberships.map((m: { userId: string }) => m.userId);
    }

    const users = await tx.user.findMany({
      where: { tenantId, id: { in: userIds }, isActive: true },
      select: { id: true, firstName: true, lastName: true },
    });

    const tasks = await tx.task.findMany({
      where: {
        tenantId,
        deletedAt: null,
        assigneeId: { in: userIds },
        dueDate: { gte: from, lte: to },
        status: { notIn: ['DONE'] },
      },
      select: { assigneeId: true },
    });

    const meetings = await tx.crmMeeting.findMany({
      where: {
        tenantId,
        deletedAt: null,
        startsAt: { gte: from, lte: to },
        attendees: { some: { userId: { in: userIds } } },
      },
      select: { attendees: { select: { userId: true } } },
    });

    const leave = await tx.leaveRequest.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: ['PENDING', 'APPROVED'] },
        userId: { in: userIds },
        startsAt: { lte: to },
        endsAt: { gte: from },
      },
      select: { userId: true, startsAt: true, endsAt: true, status: true },
    });

    const members: CapacityMember[] = users.map(
      (u: { id: string; firstName: string; lastName: string }) => {
        const taskCount = tasks.filter(
          (t: { assigneeId: string | null }) => t.assigneeId === u.id,
        ).length;
        const meetingCount = meetings.filter((m: { attendees: { userId: string | null }[] }) =>
          m.attendees.some((a) => a.userId === u.id),
        ).length;
        const userLeave = leave.filter((l: { userId: string }) => l.userId === u.id);
        const leaveDays = userLeave.reduce((sum: number, l: { startsAt: Date; endsAt: Date }) => {
          const days = Math.max(
            1,
            Math.round((l.endsAt.getTime() - l.startsAt.getTime()) / 86400000) + 1,
          );
          return sum + days;
        }, 0);
        const onLeaveNow = userLeave.some(
          (l: { startsAt: Date; endsAt: Date }) =>
            l.startsAt <= new Date() && l.endsAt >= new Date(),
        );
        const loadScore = taskCount * 2 + meetingCount + leaveDays;
        return {
          userId: u.id,
          name: `${u.firstName} ${u.lastName}`,
          taskCount,
          meetingCount,
          leaveDays,
          available: !onLeaveNow,
          loadScore,
        };
      },
    );

    members.sort((a, b) => b.loadScore - a.loadScore);

    return {
      members,
      summary: {
        headcount: members.length,
        available: members.filter((m) => m.available).length,
        onLeave: members.filter((m) => !m.available).length,
        overloaded: members.filter((m) => m.loadScore >= 8).length,
        openTasks: tasks.length,
        meetings: meetings.length,
      },
    };
  }

  async capacity(user: AuthenticatedUser, opts: { from?: string; to?: string; teamId?: string }) {
    if (!this.canViewTeam(user)) {
      throw new ForbiddenException('Capacity view requires manager access');
    }
    const tenantId = tenantIdOf(user);
    const from = opts.from ? new Date(opts.from) : new Date(Date.now() - 7 * 86400000);
    const to = opts.to ? new Date(opts.to) : new Date(Date.now() + 30 * 86400000);

    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      let ids = new Set<string>();
      if (opts.teamId) {
        const memberships = await tx.teamMember.findMany({
          where: {
            tenantId,
            deletedAt: null,
            status: 'ACTIVE',
            teamId: opts.teamId,
          },
          select: { userId: true },
        });
        ids = new Set(memberships.map((m) => m.userId));
      } else {
        const users = await tx.user.findMany({
          where: { tenantId, isActive: true },
          select: { id: true },
          take: 500,
        });
        ids = new Set(users.map((u) => u.id));
      }
      const capacity = await this.buildCapacity(tx as any, tenantId, from, to, opts.teamId, ids);
      return { from, to, ...capacity };
    });
  }

  async availability(
    user: AuthenticatedUser,
    opts: { from?: string; to?: string; teamId?: string },
  ) {
    const cap = await this.capacity(user, opts);
    return {
      from: cap.from,
      to: cap.to,
      available: cap.members.filter((m) => m.available),
      unavailable: cap.members.filter((m) => !m.available),
    };
  }

  async conflicts(user: AuthenticatedUser, opts: CalendarListQueryDto) {
    const data = await this.list(user, { ...opts, view: opts.view ?? 'team' });
    const conflicted = data.events.filter((e) => (e.conflictIds?.length ?? 0) > 0);
    return {
      view: data.view,
      from: data.from,
      to: data.to,
      count: conflicted.length,
      events: conflicted,
    };
  }

  createLeave(user: AuthenticatedUser, dto: CreateLeaveDto) {
    if (isExternalClient(user)) {
      throw new ForbiddenException('Clients cannot request leave');
    }
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.leaveRequest.create({
        data: {
          tenantId,
          userId,
          startsAt: new Date(dto.startsAt),
          endsAt: new Date(dto.endsAt),
          reason: dto.reason,
        },
      }),
    );
  }

  async reviewLeave(user: AuthenticatedUser, id: string, status: 'APPROVED' | 'REJECTED') {
    const tenantId = tenantIdOf(user);
    const reviewerId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const row = await tx.leaveRequest.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!row) throw new NotFoundException('Leave request not found');
      return tx.leaveRequest.update({
        where: { id },
        data: { status, reviewedById: reviewerId, reviewedAt: new Date() },
      });
    });
  }

  async listLeave(user: AuthenticatedUser, opts: { status?: string }) {
    const tenantId = tenantIdOf(user);
    const canApprove = hasPermission(user.permissions, Permissions.LEAVE_APPROVE);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.leaveRequest.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(canApprove ? {} : { userId: user.id }),
          ...(opts.status ? { status: opts.status as any } : {}),
        },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
          reviewedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { startsAt: 'desc' },
        take: 100,
      }),
    );
  }

  createCustomEvent(user: AuthenticatedUser, dto: CreateCalendarEventDto) {
    if (isExternalClient(user)) {
      throw new ForbiddenException('Clients cannot create calendar events');
    }
    const tenantId = tenantIdOf(user);
    const ownerId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.calendarEvent.create({
        data: {
          tenantId,
          ownerId,
          title: dto.title,
          description: dto.description,
          startsAt: new Date(dto.startsAt),
          endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
          allDay: dto.allDay ?? false,
          clientId: dto.clientId,
          projectId: dto.projectId,
          teamId: dto.teamId,
          type: dto.type ?? 'CUSTOM',
          metadata: { createdVia: 'unified-calendar' },
        },
      }),
    );
  }

  async updateCustomEvent(user: AuthenticatedUser, id: string, dto: UpdateCalendarEventDto) {
    if (isExternalClient(user)) {
      throw new ForbiddenException('Clients cannot update calendar events');
    }
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const row = await tx.calendarEvent.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!row) throw new NotFoundException('Calendar event not found');
      return tx.calendarEvent.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.startsAt !== undefined ? { startsAt: new Date(dto.startsAt) } : {}),
          ...(dto.endsAt !== undefined ? { endsAt: dto.endsAt ? new Date(dto.endsAt) : null } : {}),
          ...(dto.allDay !== undefined ? { allDay: dto.allDay } : {}),
          ...(dto.clientId !== undefined ? { clientId: dto.clientId } : {}),
          ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
          ...(dto.teamId !== undefined ? { teamId: dto.teamId } : {}),
          ...(dto.type !== undefined ? { type: dto.type } : {}),
        },
      });
    });
  }

  async deleteCustomEvent(user: AuthenticatedUser, id: string) {
    if (isExternalClient(user)) {
      throw new ForbiddenException('Clients cannot delete calendar events');
    }
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const row = await tx.calendarEvent.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!row) throw new NotFoundException('Calendar event not found');
      return tx.calendarEvent.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });
  }

  async integrationStatus(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const rows = await tx.tenantIntegration.findMany({
        where: {
          tenantId,
          provider: { in: ['GOOGLE_CALENDAR', 'OUTLOOK'] },
        },
      });
      const byProvider = new Map(rows.map((r) => [r.provider, r]));
      return {
        providers: [
          {
            provider: 'GOOGLE_CALENDAR',
            status: byProvider.get('GOOGLE_CALENDAR')?.status ?? 'DISCONNECTED',
            ready: true,
            note: 'OAuth adapter placeholder — connect when credentials are configured',
          },
          {
            provider: 'OUTLOOK',
            status: byProvider.get('OUTLOOK')?.status ?? 'DISCONNECTED',
            ready: true,
            note: 'OAuth adapter placeholder — connect when credentials are configured',
          },
        ],
      };
    });
  }

  /** Resolve whether the caller is a client role (exported for controller defaults). */
  isClient(user: AuthenticatedUser) {
    return (user.roles ?? []).includes(SystemRoles.CLIENT);
  }
}
