import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { tenantIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';

@Injectable()
export class PortalService {
  constructor(private readonly tenantContext: TenantContextService) {}

  async summary(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      let resolved = clientId ?? null;
      if (!resolved && isExternalClient(user)) {
        resolved = await resolveExternalClientId(tx, user, tenantId);
      }
      if (!resolved) {
        return {
          client: null,
          counts: {
            briefs: 0,
            approvalsWaiting: 0,
            openTickets: 0,
            invoicesOpen: 0,
            invoicesOverdue: 0,
            invoicesPaid: 0,
            upcomingMeetings: 0,
            conversations: 0,
            upcomingContent: 0,
            reports: 0,
            activeProjects: 0,
          },
          paymentStatus: { openAmount: 0, paidAmount: 0, currency: 'USD' },
          upcomingMeetings: [],
          recentInvoices: [],
          links: this.links(),
        };
      }

      const now = new Date();
      const in30 = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 30);

      const [
        client,
        briefs,
        approvalsDeliverables,
        approvalsPosts,
        openTickets,
        invoices,
        upcomingMeetings,
        conversations,
        upcomingContent,
        reports,
        activeProjects,
      ] = await Promise.all([
        tx.crmClient.findFirst({
          where: { id: resolved, tenantId, deletedAt: null },
          select: { id: true, name: true, email: true, status: true },
        }),
        tx.brief.count({ where: { tenantId, clientId: resolved, deletedAt: null } }),
        tx.deliverable.count({
          where: {
            tenantId,
            deletedAt: null,
            approvalStage: 'CLIENT_REVIEW',
            project: { clientId: resolved },
          },
        }),
        tx.socialPost.count({
          where: {
            tenantId,
            deletedAt: null,
            approvalStage: 'CLIENT_REVIEW',
            project: { clientId: resolved },
          },
        }),
        tx.supportTicket.count({
          where: {
            tenantId,
            clientId: resolved,
            deletedAt: null,
            status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_ON_CLIENT'] },
          },
        }),
        tx.invoice.findMany({
          where: { tenantId, clientId: resolved, deletedAt: null },
          select: {
            id: true,
            number: true,
            status: true,
            amount: true,
            currency: true,
            dueDate: true,
            paidAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
        tx.calendarEvent.findMany({
          where: {
            tenantId,
            clientId: resolved,
            deletedAt: null,
            type: 'MEETING',
            startsAt: { gte: now },
          },
          orderBy: { startsAt: 'asc' },
          take: 5,
          select: { id: true, title: true, startsAt: true, endsAt: true },
        }),
        tx.conversation.count({
          where: { tenantId, clientId: resolved, deletedAt: null },
        }),
        tx.socialPost.count({
          where: {
            tenantId,
            deletedAt: null,
            status: { in: ['SCHEDULED', 'APPROVED'] },
            scheduledAt: { gte: now, lte: in30 },
            project: { clientId: resolved },
          },
        }),
        tx.generatedReport.count({
          where: { tenantId, clientId: resolved },
        }),
        tx.project.count({
          where: { tenantId, clientId: resolved, deletedAt: null, status: 'ACTIVE' },
        }),
      ]);

      const invoicesOpen = invoices.filter((i) => i.status === 'SENT' || i.status === 'OVERDUE');
      const invoicesOverdue = invoices.filter((i) => i.status === 'OVERDUE');
      const invoicesPaid = invoices.filter((i) => i.status === 'PAID');
      const currency = invoices[0]?.currency ?? 'USD';
      const openAmount = invoicesOpen.reduce((sum, i) => sum + Number(i.amount || 0), 0);
      const paidAmount = invoicesPaid.reduce((sum, i) => sum + Number(i.amount || 0), 0);
      const toIso = (v: Date | string | null | undefined) => (v ? new Date(v).toISOString() : null);

      const payload = {
        client,
        counts: {
          briefs,
          approvalsWaiting: approvalsDeliverables + approvalsPosts,
          openTickets,
          invoicesOpen: invoicesOpen.length,
          invoicesOverdue: invoicesOverdue.length,
          invoicesPaid: invoicesPaid.length,
          upcomingMeetings: upcomingMeetings.length,
          conversations,
          upcomingContent,
          reports,
          activeProjects,
        },
        paymentStatus: { openAmount, paidAmount, currency },
        upcomingMeetings: upcomingMeetings.map((m) => ({
          id: m.id,
          title: m.title,
          startsAt: toIso(m.startsAt),
          endsAt: toIso(m.endsAt),
        })),
        recentInvoices: invoices.slice(0, 5).map((inv) => ({
          id: inv.id,
          number: inv.number,
          status: inv.status,
          amount: Number(inv.amount),
          currency: inv.currency,
          dueDate: toIso(inv.dueDate),
          paidAt: toIso(inv.paidAt),
        })),
        links: this.links(),
      };

      return sanitizeForClient(user, payload);
    });
  }

  private links() {
    return [
      { key: 'briefs', label: 'Briefs', href: '/app/briefs' },
      { key: 'approvals', label: 'Approvals', href: '/app/approvals' },
      { key: 'tickets', label: 'Help Desk', href: '/app/support' },
      { key: 'invoices', label: 'Invoices', href: '/app/finance' },
      { key: 'reports', label: 'Reports', href: '/app/reports' },
      { key: 'meetings', label: 'Meetings', href: '/app/calendar' },
      { key: 'messages', label: 'Messages', href: '/app/inbox' },
      { key: 'content', label: 'Content Calendar', href: '/app/content-calendar' },
      { key: 'progress', label: 'Progress', href: '/app/progress' },
      { key: 'files', label: 'Files', href: '/app/files' },
    ];
  }
}
