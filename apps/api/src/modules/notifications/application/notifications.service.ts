import { BadRequestException, Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { QueueService } from '../../../infrastructure/queue/queue.service';
import { EventsGateway } from '../../../infrastructure/realtime/events.gateway';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';
import { CHANNELS, NOTIFICATION_TOPICS, topicAllowed } from './notification-catalog';

export interface NotifyInput {
  tenantId: string;
  userId: string;
  type: string;
  title: string;
  body?: string;
  linkUrl?: string;
  resource?: string;
  resourceId?: string;
  email?: string;
  metadata?: Record<string, unknown>;
}

type Channel = 'IN_APP' | 'EMAIL' | 'SLACK' | 'WHATSAPP';
type Cadence = 'REALTIME' | 'DAILY' | 'WEEKLY';

type PrefRow = {
  channel: Channel;
  cadence: Cadence;
  enabled: boolean;
  topics: Record<string, boolean> | null;
};

@Injectable()
export class NotificationsService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly events: EventsGateway,
    private readonly queue: QueueService,
  ) {}

  meta() {
    return {
      topics: NOTIFICATION_TOPICS,
      channels: CHANNELS,
      cadences: [
        { key: 'REALTIME', label: 'Realtime' },
        { key: 'DAILY', label: 'Daily digest' },
        { key: 'WEEKLY', label: 'Weekly digest' },
      ],
    };
  }

  private async loadPrefs(tx: any, tenantId: string, userId: string) {
    const rows = (await tx.notificationPreference.findMany({
      where: { tenantId, userId },
    })) as PrefRow[];
    return new Map<Channel, PrefRow>(rows.map((r) => [r.channel, r]));
  }

  private async ensureDefaultPrefs(tx: any, tenantId: string, userId: string) {
    const existing = await tx.notificationPreference.count({ where: { tenantId, userId } });
    if (existing > 0) return;
    await tx.notificationPreference.createMany({
      data: [
        { tenantId, userId, channel: 'IN_APP', cadence: 'REALTIME', enabled: true, topics: {} },
        { tenantId, userId, channel: 'EMAIL', cadence: 'DAILY', enabled: true, topics: {} },
        { tenantId, userId, channel: 'SLACK', cadence: 'REALTIME', enabled: false, topics: {} },
        { tenantId, userId, channel: 'WHATSAPP', cadence: 'REALTIME', enabled: false, topics: {} },
      ],
    });
  }

  async notify(input: NotifyInput) {
    return this.tenantContext.runWithContext(
      { tenantId: input.tenantId, isPlatformAdmin: false },
      async (tx) => {
        await this.ensureDefaultPrefs(tx, input.tenantId, input.userId);
        const prefs = await this.loadPrefs(tx, input.tenantId, input.userId);

        const inApp = prefs.get('IN_APP');
        const emailPref = prefs.get('EMAIL');
        const slackPref = prefs.get('SLACK');
        const waPref = prefs.get('WHATSAPP');

        let row: any = null;

        if (!inApp || (inApp.enabled && topicAllowed(inApp.topics as any, input.type))) {
          row = await tx.notification.create({
            data: {
              tenantId: input.tenantId,
              userId: input.userId,
              type: input.type,
              title: input.title,
              body: input.body,
              linkUrl: input.linkUrl,
              resource: input.resource,
              resourceId: input.resourceId,
              channel: 'IN_APP',
              metadata: {
                ...(input.metadata ?? {}),
                digestPending:
                  emailPref?.enabled &&
                  emailPref.cadence !== 'REALTIME' &&
                  topicAllowed(emailPref.topics as any, input.type)
                    ? emailPref.cadence
                    : null,
              },
            },
          });
          this.events.emitToUser(input.userId, 'notification:new', row);
        }

        const emailEnabled =
          emailPref?.enabled !== false && topicAllowed(emailPref?.topics as any, input.type);
        if (emailEnabled && (emailPref?.cadence ?? 'REALTIME') === 'REALTIME') {
          const user = await tx.user.findFirst({
            where: { id: input.userId },
            select: { email: true },
          });
          const to = input.email || user?.email;
          if (to) {
            await this.queue.enqueueEmail({
              to,
              subject: input.title,
              html: `<p>${input.body ?? input.title}</p>${
                input.linkUrl ? `<p><a href="${input.linkUrl}">Open</a></p>` : ''
              }`,
              text: input.body ?? input.title,
            });
          }
        }

        // Future channel stubs — logged in metadata only when enabled.
        if (slackPref?.enabled && topicAllowed(slackPref.topics as any, input.type)) {
          await tx.notification.create({
            data: {
              tenantId: input.tenantId,
              userId: input.userId,
              type: input.type,
              title: `[Slack stub] ${input.title}`,
              body: input.body,
              linkUrl: input.linkUrl,
              resource: input.resource,
              resourceId: input.resourceId,
              channel: 'SLACK',
              metadata: { provider: 'SLACK', status: 'ready', ...(input.metadata ?? {}) },
            },
          });
        }
        if (waPref?.enabled && topicAllowed(waPref.topics as any, input.type)) {
          await tx.notification.create({
            data: {
              tenantId: input.tenantId,
              userId: input.userId,
              type: input.type,
              title: `[WhatsApp stub] ${input.title}`,
              body: input.body,
              linkUrl: input.linkUrl,
              resource: input.resource,
              resourceId: input.resourceId,
              channel: 'WHATSAPP',
              metadata: { provider: 'WHATSAPP', status: 'ready', ...(input.metadata ?? {}) },
            },
          });
        }

        return row;
      },
    );
  }

  list(
    user: AuthenticatedUser,
    opts: { unreadOnly?: boolean; type?: string; channel?: string; limit?: number } = {},
  ) {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.notification.findMany({
        where: {
          tenantId,
          userId,
          ...(opts.unreadOnly ? { readAt: null } : {}),
          ...(opts.type ? { type: opts.type } : {}),
          ...(opts.channel ? { channel: opts.channel as any } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: opts.limit ?? 80,
      }),
    );
  }

  unreadCount(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const count = await tx.notification.count({
        where: { tenantId, userId, readAt: null, channel: 'IN_APP' },
      });
      return { count };
    });
  }

  async markRead(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.notification.updateMany({
        where: { id, tenantId, userId },
        data: { readAt: new Date() },
      }),
    );
  }

  async markAllRead(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.notification.updateMany({
        where: { tenantId, userId, readAt: null },
        data: { readAt: new Date() },
      }),
    );
  }

  async getPreferences(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      await this.ensureDefaultPrefs(tx, tenantId, userId);
      return tx.notificationPreference.findMany({ where: { tenantId, userId } });
    });
  }

  async upsertPreference(
    user: AuthenticatedUser,
    dto: {
      channel: Channel;
      cadence: Cadence;
      enabled: boolean;
      topics?: Record<string, boolean>;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    if (!CHANNELS.some((c) => c.key === dto.channel)) {
      throw new BadRequestException('Invalid channel');
    }
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.notificationPreference.upsert({
        where: { tenantId_userId_channel: { tenantId, userId, channel: dto.channel } },
        create: {
          tenantId,
          userId,
          channel: dto.channel,
          cadence: dto.cadence,
          enabled: dto.enabled,
          topics: dto.topics ?? {},
        },
        update: {
          cadence: dto.cadence,
          enabled: dto.enabled,
          ...(dto.topics ? { topics: dto.topics } : {}),
        },
      }),
    );
  }

  listDigests(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.notificationDigest.findMany({
        where: { tenantId, userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    );
  }

  async runDigest(user: AuthenticatedUser, cadence: 'DAILY' | 'WEEKLY') {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    const hours = cadence === 'DAILY' ? 24 : 24 * 7;
    const periodEnd = new Date();
    const periodStart = new Date(Date.now() - hours * 3600000);

    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      await this.ensureDefaultPrefs(tx, tenantId, userId);
      const emailPref = await tx.notificationPreference.findFirst({
        where: { tenantId, userId, channel: 'EMAIL' },
      });

      const items = await tx.notification.findMany({
        where: {
          tenantId,
          userId,
          channel: 'IN_APP',
          createdAt: { gte: periodStart, lte: periodEnd },
          digestId: null,
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      });

      const byType: Record<string, number> = {};
      for (const item of items) {
        byType[item.type] = (byType[item.type] ?? 0) + 1;
      }

      const title = `${cadence === 'DAILY' ? 'Daily' : 'Weekly'} digest · ${items.length} updates`;
      const digest = await tx.notificationDigest.create({
        data: {
          tenantId,
          userId,
          cadence,
          channel: 'EMAIL',
          periodStart,
          periodEnd,
          title,
          itemCount: items.length,
          summaryJson: {
            byType,
            sample: items.slice(0, 12).map((i) => ({ id: i.id, type: i.type, title: i.title })),
          },
          sentAt: new Date(),
        },
      });

      if (items.length) {
        await tx.notification.updateMany({
          where: { id: { in: items.map((i) => i.id) } },
          data: { digestId: digest.id },
        });
      }

      if (emailPref?.enabled !== false) {
        const recipient = await tx.user.findFirst({
          where: { id: userId },
          select: { email: true },
        });
        if (recipient?.email) {
          const lines = items
            .slice(0, 20)
            .map((i) => `• ${i.title}${i.body ? ` — ${i.body}` : ''}`)
            .join('<br/>');
          await this.queue.enqueueEmail({
            to: recipient.email,
            subject: title,
            html: `<h2>${title}</h2><p>${items.length} notifications from ${periodStart.toISOString()} to ${periodEnd.toISOString()}.</p><p>${lines || 'No new items.'}</p>`,
            text: `${title}\n${items.length} notifications`,
          });
        }
      }

      return digest;
    });
  }

  /** Demo helper: emit sample notifications for each catalog topic. */
  async seedDemo(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    const userId = userIdOf(user);
    const samples = [
      {
        type: 'task.assigned',
        title: 'Task assigned: Export social cutdowns',
        linkUrl: '/app/tasks',
      },
      {
        type: 'task.deadline',
        title: 'Deadline tomorrow: Storyboard teaser cut',
        linkUrl: '/app/tasks',
      },
      {
        type: 'approval.deliverable',
        title: 'Deliverable moved to Client Review',
        linkUrl: '/app/approvals',
      },
      {
        type: 'comment.new',
        title: 'New comment on Brand guidelines v1',
        linkUrl: '/app/deliverables',
      },
      {
        type: 'meeting.reminder',
        title: 'Meeting in 1 hour: Weekly client sync',
        linkUrl: '/app/meetings',
      },
      {
        type: 'deliverable.submitted',
        title: 'Deliverable submitted for review',
        linkUrl: '/app/approvals',
      },
      { type: 'invoice.sent', title: 'Invoice INV-1042 sent', linkUrl: '/app/settings/billing' },
      {
        type: 'ticket.assigned',
        title: 'Ticket assigned: Logo export pixelates',
        linkUrl: '/app/support',
      },
    ];
    const created = [];
    for (const s of samples) {
      created.push(
        await this.notify({
          tenantId,
          userId,
          type: s.type,
          title: s.title,
          body:
            s.type === 'invoice.sent'
              ? 'Northwind Retail invoice was emailed to AP.'
              : s.type === 'ticket.assigned'
                ? 'Assigned to you — check SLA before end of day.'
                : s.type === 'meeting.reminder'
                  ? 'Join from Calendar when it is time.'
                  : 'Open the link for full context and next actions.',
          linkUrl: s.linkUrl,
          resource: s.type.split('.')[0],
        }),
      );
    }
    return { count: created.filter(Boolean).length };
  }
}
