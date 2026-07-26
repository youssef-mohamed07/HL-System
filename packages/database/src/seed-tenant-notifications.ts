import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

type Sample = {
  type: string;
  title: string;
  body: string;
  linkUrl: string;
  hoursAgo: number;
  read?: boolean;
};

const SAMPLES: Sample[] = [
  {
    type: 'ticket.assigned',
    title: 'Ticket assigned: Logo export pixelates on Instagram',
    body: 'Alex Designer was assigned. SLA due in under 2 hours.',
    linkUrl: '/app/support',
    hoursAgo: 1,
  },
  {
    type: 'invoice.sent',
    title: 'Invoice INV-1042 sent',
    body: 'Northwind Retail · $4,800 · awaiting payment.',
    linkUrl: '/app/finance',
    hoursAgo: 3,
  },
  {
    type: 'task.deadline',
    title: 'Deadline today: Export social cutdowns',
    body: 'Due end of day. 3 checklist items still open.',
    linkUrl: '/app/tasks',
    hoursAgo: 5,
  },
  {
    type: 'approval.deliverable',
    title: 'Approval needed: Homepage hero options',
    body: 'Moved to Creative Director Review — your action.',
    linkUrl: '/app/approvals',
    hoursAgo: 8,
  },
  {
    type: 'meeting.reminder',
    title: 'Meeting in 30 min: Weekly client sync',
    body: 'Northwind Retail · Google Meet link attached on the calendar event.',
    linkUrl: '/app/meetings',
    hoursAgo: 12,
  },
  {
    type: 'ticket.escalated',
    title: 'Ticket escalated: Campaign assets needed today',
    body: 'SLA breached. Priority CRITICAL — escalate to manager.',
    linkUrl: '/app/support',
    hoursAgo: 14,
  },
  {
    type: 'brief.submitted',
    title: 'Brief submitted: Summer launch microsite',
    body: 'Client submitted for review. Accept to spawn the task blueprint.',
    linkUrl: '/app/briefs',
    hoursAgo: 20,
  },
  {
    type: 'message.new',
    title: 'New message from Sam Client',
    body: '“Can we review the hero options before Friday?”',
    linkUrl: '/app/inbox',
    hoursAgo: 26,
    read: true,
  },
  {
    type: 'task.assigned',
    title: 'Task assigned: Export social cutdowns',
    body: 'You were added as assignee on the Brand system refresh project.',
    linkUrl: '/app/tasks',
    hoursAgo: 30,
    read: true,
  },
  {
    type: 'comment.new',
    title: 'New comment on deliverable',
    body: 'Company Owner left feedback on Approval workflow demo pack.',
    linkUrl: '/app/deliverables',
    hoursAgo: 36,
    read: true,
  },
];

/**
 * Seeds default notification preferences + sample inbox items (idempotent).
 */
export async function seedTenantNotifications(
  tx: Tx,
  tenantId: string,
  ownerId?: string,
  extraUserIds: string[] = [],
): Promise<void> {
  if (!ownerId) return;

  const userIds = [...new Set([ownerId, ...extraUserIds])];

  for (const userId of userIds) {
    for (const channel of ['IN_APP', 'EMAIL', 'SLACK', 'WHATSAPP'] as const) {
      const existing = await tx.notificationPreference.findFirst({
        where: { tenantId, userId, channel },
      });
      if (!existing) {
        await tx.notificationPreference.create({
          data: {
            tenantId,
            userId,
            channel,
            cadence: channel === 'EMAIL' ? 'DAILY' : 'REALTIME',
            enabled: channel === 'IN_APP' || channel === 'EMAIL',
            topics: {},
          },
        });
      }
    }
  }

  for (const sample of SAMPLES) {
    const already = await tx.notification.findFirst({
      where: { tenantId, userId: ownerId, title: sample.title },
    });
    const createdAt = new Date(Date.now() - sample.hoursAgo * 3600000);
    if (already) {
      await tx.notification.update({
        where: { id: already.id },
        data: {
          body: sample.body,
          type: sample.type,
          linkUrl: sample.linkUrl,
          readAt: sample.read ? (already.readAt ?? createdAt) : null,
          createdAt,
        },
      });
      continue;
    }

    await tx.notification.create({
      data: {
        tenantId,
        userId: ownerId,
        type: sample.type,
        title: sample.title,
        body: sample.body,
        linkUrl: sample.linkUrl,
        channel: 'IN_APP',
        resource: sample.type.split('.')[0],
        readAt: sample.read ? createdAt : null,
        createdAt,
        metadata: { seeded: true },
      },
    });
  }

  for (const userId of extraUserIds) {
    for (const sample of SAMPLES.slice(0, 4)) {
      const already = await tx.notification.findFirst({
        where: { tenantId, userId, title: sample.title },
      });
      if (already) continue;
      await tx.notification.create({
        data: {
          tenantId,
          userId,
          type: sample.type,
          title: sample.title,
          body: sample.body,
          linkUrl: sample.linkUrl,
          channel: 'IN_APP',
          resource: sample.type.split('.')[0],
          metadata: { seeded: true },
        },
      });
    }
  }
}
