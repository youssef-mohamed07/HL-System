import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

function atLocal(year: number, monthIndex: number, day: number, hour = 10, minute = 0) {
  return new Date(year, monthIndex, day, hour, minute, 0, 0);
}

/**
 * Seeds a dense unified-calendar demo for the current month (idempotent).
 */
export async function seedTenantCalendar(
  tx: Tx,
  tenantId: string,
  ownerId?: string,
  workerId?: string,
): Promise<void> {
  if (!ownerId) return;

  const clients = await tx.crmClient.findMany({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    take: 4,
  });
  const projects = await tx.project.findMany({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    take: 4,
  });
  const team = await tx.team.findFirst({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });

  const client = clients[0];
  const project = projects[0];
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();

  const customEvents: Array<{
    title: string;
    type: 'CUSTOM' | 'MILESTONE' | 'DEADLINE' | 'MEETING';
    day: number;
    hour?: number;
    durationHours?: number;
    allDay?: boolean;
    description: string;
    projectIndex?: number;
    clientIndex?: number;
  }> = [
    {
      title: 'Kickoff sync — Q3 delivery',
      type: 'MEETING',
      day: 2,
      hour: 10,
      durationHours: 1,
      description: 'Align scope, owners, and milestone dates.',
    },
    {
      title: 'Creative stand-up',
      type: 'MEETING',
      day: 3,
      hour: 9,
      durationHours: 0.5,
      description: 'Daily delivery pulse.',
      projectIndex: 1,
    },
    {
      title: 'Brand guidelines milestone',
      type: 'MILESTONE',
      day: 7,
      allDay: true,
      description: 'External milestone visible on client calendar.',
    },
    {
      title: 'Internal creative review block',
      type: 'CUSTOM',
      day: 8,
      hour: 14,
      durationHours: 2,
      description: 'CD + design review window.',
    },
    {
      title: 'Client presentation dry-run',
      type: 'MEETING',
      day: 10,
      hour: 11,
      durationHours: 1.5,
      description: 'Walk through decks before the client call.',
      clientIndex: 1,
      projectIndex: 1,
    },
    {
      title: 'Campaign assets deadline',
      type: 'DEADLINE',
      day: 12,
      allDay: true,
      description: 'Final export cut-off for paid boost.',
      projectIndex: 1,
    },
    {
      title: 'Website IA workshop',
      type: 'CUSTOM',
      day: 15,
      hour: 13,
      durationHours: 2,
      description: 'Sitemap + homepage wireframe workshop.',
      projectIndex: 2,
    },
    {
      title: 'Launch readiness milestone',
      type: 'MILESTONE',
      day: 18,
      allDay: true,
      description: 'Go / no-go for social launch.',
      projectIndex: 1,
    },
    {
      title: 'Retainer planning session',
      type: 'MEETING',
      day: 21,
      hour: 16,
      durationHours: 1,
      description: 'Next-month capacity and retainers.',
    },
    {
      title: 'Invoice follow-ups block',
      type: 'CUSTOM',
      day: 23,
      hour: 11,
      durationHours: 1,
      description: 'AR chase + statement prep.',
    },
    {
      title: 'Month-end delivery deadline',
      type: 'DEADLINE',
      day: Math.min(28, daysInMonth),
      allDay: true,
      description: 'Everything client-facing must be approved.',
    },
    {
      title: 'Team retro',
      type: 'CUSTOM',
      day: Math.min(29, daysInMonth),
      hour: 15,
      durationHours: 1,
      description: 'What shipped, what blocked, what next.',
    },
  ];

  for (const ev of customEvents) {
    if (ev.day > daysInMonth) continue;
    const existing = await tx.calendarEvent.findFirst({
      where: { tenantId, title: ev.title, deletedAt: null },
    });
    const startsAt = ev.allDay
      ? atLocal(y, m, ev.day, 0, 0)
      : atLocal(y, m, ev.day, ev.hour ?? 10, 0);
    const endsAt = ev.allDay
      ? atLocal(y, m, ev.day, 23, 59)
      : new Date(startsAt.getTime() + (ev.durationHours ?? 1) * 3600000);
    const projectId = projects[ev.projectIndex ?? 0]?.id ?? project?.id;
    const clientId = clients[ev.clientIndex ?? 0]?.id ?? client?.id;

    if (!existing) {
      await tx.calendarEvent.create({
        data: {
          tenantId,
          ownerId,
          clientId,
          projectId,
          teamId: team?.id,
          type: ev.type,
          title: ev.title,
          description: ev.description,
          startsAt,
          endsAt,
          allDay: Boolean(ev.allDay),
          metadata: { seeded: true, integrationsReady: ['GOOGLE_CALENDAR', 'OUTLOOK'] },
        },
      });
    } else {
      await tx.calendarEvent.update({
        where: { id: existing.id },
        data: {
          startsAt,
          endsAt,
          allDay: Boolean(ev.allDay),
          type: ev.type,
          description: ev.description,
          clientId,
          projectId,
          teamId: team?.id,
          deletedAt: null,
        },
      });
    }
  }

  // Spread CRM meetings across the month + refresh calendar copies.
  const meetings = await tx.crmMeeting.findMany({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    take: 12,
    select: {
      id: true,
      title: true,
      durationMin: true,
      notes: true,
      conferenceUrl: true,
      conferenceProvider: true,
      clientId: true,
      projectId: true,
      createdById: true,
      attendees: { select: { userId: true } },
    },
  });
  for (const [index, meeting] of meetings.entries()) {
    const day = 3 + ((index * 2) % Math.max(daysInMonth - 4, 1));
    const startsAt = atLocal(y, m, day, 9 + (index % 5), 0);
    const endsAt = new Date(startsAt.getTime() + (meeting.durationMin || 30) * 60000);
    await tx.crmMeeting.update({
      where: { id: meeting.id },
      data: { startsAt },
    });
    await tx.calendarEvent.updateMany({
      where: { tenantId, sourceType: 'CRM_MEETING', sourceId: meeting.id, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    const ownerIds = new Set<string>();
    if (meeting.createdById) ownerIds.add(meeting.createdById);
    for (const a of meeting.attendees) {
      if (a.userId) ownerIds.add(a.userId);
    }
    const description = [
      meeting.notes,
      meeting.conferenceUrl ? `Join: ${meeting.conferenceUrl}` : null,
    ]
      .filter(Boolean)
      .join('\n\n');
    for (const oid of ownerIds) {
      await tx.calendarEvent.create({
        data: {
          tenantId,
          ownerId: oid,
          clientId: meeting.clientId,
          projectId: meeting.projectId,
          type: 'MEETING',
          title: meeting.title,
          description: description || null,
          startsAt,
          endsAt,
          sourceType: 'CRM_MEETING',
          sourceId: meeting.id,
          metadata: {
            conferenceUrl: meeting.conferenceUrl,
            conferenceProvider: meeting.conferenceProvider,
            seeded: true,
          },
        },
      });
    }
  }

  // Spread task due dates across the month so the board isn't empty early on.
  const openTasks = await tx.task.findMany({
    where: { tenantId, deletedAt: null, archivedAt: null },
    orderBy: { createdAt: 'asc' },
    take: 18,
    select: { id: true },
  });
  for (const [index, task] of openTasks.entries()) {
    const day = 1 + ((index * 2) % Math.max(daysInMonth - 1, 1));
    await tx.task.update({
      where: { id: task.id },
      data: { dueDate: atLocal(y, m, day, 18, 0) },
    });
  }

  // Deliverables: give a few due-ish dates via linked task (projection uses task due).
  const deliverables = await tx.deliverable.findMany({
    where: { tenantId, deletedAt: null },
    take: 6,
    select: { id: true, taskId: true, projectId: true, name: true },
  });
  for (const [index, d] of deliverables.entries()) {
    if (!d.taskId) continue;
    const day = 4 + ((index * 3) % Math.max(daysInMonth - 4, 1));
    await tx.task.update({
      where: { id: d.taskId },
      data: { dueDate: atLocal(y, m, day, 17, 0) },
    });
  }

  // Social content scheduled across the month
  const posts = await tx.socialPost.findMany({
    where: { tenantId, deletedAt: null },
    take: 8,
    select: { id: true },
  });
  for (const [index, post] of posts.entries()) {
    const day = 5 + ((index * 3) % Math.max(daysInMonth - 5, 1));
    await tx.socialPost.update({
      where: { id: post.id },
      data: {
        scheduledAt: atLocal(y, m, day, 12 + (index % 4), 0),
        status: 'SCHEDULED',
      },
    });
  }

  // Project milestones / deadlines on project dueDate
  for (const [index, proj] of projects.entries()) {
    const day = Math.min(10 + index * 7, daysInMonth);
    await tx.project.update({
      where: { id: proj.id },
      data: { dueDate: atLocal(y, m, day, 0, 0) },
    });
  }

  const leaveUserId = workerId || ownerId;
  const leaveDay = Math.min(16, daysInMonth);
  const leaveStart = atLocal(y, m, leaveDay, 0, 0);
  const leaveEnd = atLocal(y, m, Math.min(leaveDay + 1, daysInMonth), 0, 0);

  const existingLeave = await tx.leaveRequest.findFirst({
    where: {
      tenantId,
      userId: leaveUserId,
      reason: 'Personal day — demo leave for capacity view',
      deletedAt: null,
    },
  });
  if (!existingLeave) {
    await tx.leaveRequest.create({
      data: {
        tenantId,
        userId: leaveUserId,
        startsAt: leaveStart,
        endsAt: leaveEnd,
        reason: 'Personal day — demo leave for capacity view',
        status: 'APPROVED',
        reviewedById: ownerId,
        reviewedAt: new Date(),
      },
    });
  } else {
    await tx.leaveRequest.update({
      where: { id: existingLeave.id },
      data: {
        startsAt: leaveStart,
        endsAt: leaveEnd,
        status: 'APPROVED',
        deletedAt: null,
      },
    });
  }

  // A second leave for overlap/conflict demo (owner, same afternoon as a meeting)
  const conflictLeaveTitle = 'Half-day leave — conflict demo';
  const conflictDay = 10;
  if (conflictDay <= daysInMonth) {
    const existingConflictLeave = await tx.leaveRequest.findFirst({
      where: {
        tenantId,
        userId: ownerId,
        reason: conflictLeaveTitle,
        deletedAt: null,
      },
    });
    const cStart = atLocal(y, m, conflictDay, 0, 0);
    const cEnd = atLocal(y, m, conflictDay, 0, 0);
    if (!existingConflictLeave) {
      await tx.leaveRequest.create({
        data: {
          tenantId,
          userId: ownerId,
          startsAt: cStart,
          endsAt: cEnd,
          reason: conflictLeaveTitle,
          status: 'APPROVED',
          reviewedById: ownerId,
          reviewedAt: new Date(),
        },
      });
    } else {
      await tx.leaveRequest.update({
        where: { id: existingConflictLeave.id },
        data: { startsAt: cStart, endsAt: cEnd, status: 'APPROVED', deletedAt: null },
      });
    }
  }

  for (const provider of ['GOOGLE_CALENDAR', 'OUTLOOK'] as const) {
    await tx.tenantIntegration.upsert({
      where: { tenantId_provider: { tenantId, provider } },
      create: {
        tenantId,
        provider,
        status: 'DISCONNECTED',
        credentials: {},
        metadata: { stub: true, readyForOAuth: true },
      },
      update: {
        metadata: { stub: true, readyForOAuth: true },
      },
    });
  }
}
