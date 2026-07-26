import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { NotificationsService } from '../../notifications/application/notifications.service';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';

@Injectable()
export class MessagingService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationsService,
  ) {}

  listConversations(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const clientId = isExternalClient(user)
        ? ((await resolveExternalClientId(tx, user, tenantId)) ?? '__none__')
        : undefined;
      const rows = await tx.conversation.findMany({
        where: { tenantId, deletedAt: null, ...(clientId ? { clientId } : {}) },
        include: {
          client: { select: { id: true, name: true } },
          staffUser: { select: { id: true, firstName: true, lastName: true } },
          messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      });
      return sanitizeForClient(user, rows);
    });
  }

  createConversation(
    user: AuthenticatedUser,
    dto: { clientId: string; subject?: string; staffUserId?: string },
  ) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.conversation.create({
        data: {
          tenantId,
          clientId: dto.clientId,
          subject: dto.subject ?? 'Account conversation',
          staffUserId: dto.staffUserId ?? user.id,
        },
      }),
    );
  }

  listMessages(user: AuthenticatedUser, conversationId: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.message.findMany({
        where: { tenantId, conversationId, deletedAt: null },
        include: { sender: { select: { id: true, firstName: true, lastName: true } } },
        orderBy: { createdAt: 'asc' },
        take: 200,
      }),
    );
  }

  async postMessage(user: AuthenticatedUser, conversationId: string, body: string) {
    const tenantId = tenantIdOf(user);
    const senderId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const conversation = await tx.conversation.findFirst({
        where: { id: conversationId, tenantId },
      });
      if (!conversation) throw new NotFoundException('Conversation not found');
      const message = await tx.message.create({
        data: { tenantId, conversationId, senderId, body },
        include: { sender: { select: { id: true, firstName: true, lastName: true } } },
      });
      await tx.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });
      const notifyUserId =
        conversation.staffUserId && conversation.staffUserId !== senderId
          ? conversation.staffUserId
          : null;
      if (notifyUserId) {
        await this.notifications.notify({
          tenantId,
          userId: notifyUserId,
          type: 'message.new',
          title: 'New message',
          body: body.slice(0, 140),
          linkUrl: '/app/inbox',
          resource: 'conversation',
          resourceId: conversationId,
        });
      }
      return message;
    });
  }
}
