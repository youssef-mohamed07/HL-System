import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

type DemoTicket = {
  subject: string;
  description: string;
  category: 'BUG' | 'REVISION' | 'BILLING' | 'URGENT' | 'GENERAL';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | 'CRITICAL';
  status: 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'WAITING_ON_CLIENT' | 'RESOLVED' | 'CLOSED';
  /** Hours from now until SLA (negative = already overdue). */
  hoursAgoSla: number;
  escalate?: boolean;
};

const DEMOS: DemoTicket[] = [
  {
    subject: 'Logo export pixelates on Instagram',
    description:
      'PNG export looks soft on Stories. Client needs a crisp 1080×1920 cut by EOD. Canva + brand kit linked in the brief.',
    category: 'BUG',
    priority: 'HIGH',
    status: 'OPEN',
    hoursAgoSla: -2,
    escalate: true,
  },
  {
    subject: 'Revise homepage hero copy',
    description:
      'Tone feels too corporate. Keep the offer, soften the headline, and keep under 18 words. Reference last week’s email subject lines.',
    category: 'REVISION',
    priority: 'MEDIUM',
    status: 'ASSIGNED',
    hoursAgoSla: 20,
  },
  {
    subject: 'Invoice discrepancy for June',
    description:
      'Client says line item “Brand system refresh — Phase 2” was billed twice. Finance to confirm against Stripe + PO-4821.',
    category: 'BILLING',
    priority: 'HIGH',
    status: 'WAITING_ON_CLIENT',
    hoursAgoSla: 10,
  },
  {
    subject: 'Campaign assets needed today',
    description:
      'Paid social launch tonight. Need final Reel cut + 3 statics in primary + dark variants. Priority over everything else today.',
    category: 'URGENT',
    priority: 'CRITICAL',
    status: 'IN_PROGRESS',
    hoursAgoSla: 1,
  },
  {
    subject: 'General question about brand kit access',
    description:
      'New stakeholder can’t open the shared brand kit folder. Access restored and walkthrough sent — marking resolved.',
    category: 'GENERAL',
    priority: 'LOW',
    status: 'RESOLVED',
    hoursAgoSla: 48,
  },
  {
    subject: 'Website form not sending leads',
    description:
      'Contact form on /contact returns 200 but CRM isn’t getting submissions since yesterday 14:00. Check webhook + spam folder.',
    category: 'BUG',
    priority: 'URGENT',
    status: 'IN_PROGRESS',
    hoursAgoSla: -5,
    escalate: true,
  },
  {
    subject: 'Need Canva edit rights for summer pack',
    description:
      'Marketing coordinator needs edit (not view) on the Summer campaign Canva folder before Monday standup.',
    category: 'GENERAL',
    priority: 'MEDIUM',
    status: 'OPEN',
    hoursAgoSla: 30,
  },
  {
    subject: 'Billing: add CC to next invoice',
    description:
      'AP wants invoices copied to ap@northwind.example starting next cycle. Update billing contacts on the client record.',
    category: 'BILLING',
    priority: 'LOW',
    status: 'ASSIGNED',
    hoursAgoSla: 72,
  },
];

/**
 * Seeds demo help-desk tickets across categories / priorities (idempotent).
 */
export async function seedTenantTickets(
  tx: Tx,
  tenantId: string,
  ownerId?: string,
  workerId?: string,
): Promise<void> {
  if (!ownerId) return;

  const client = await tx.crmClient.findFirst({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  const project = await tx.project.findFirst({
    where: { tenantId, deletedAt: null, status: 'ACTIVE' },
    orderBy: { createdAt: 'asc' },
  });
  if (!client) return;

  const assigneeId = workerId || ownerId;

  for (const demo of DEMOS) {
    let ticket = await tx.supportTicket.findFirst({
      where: { tenantId, subject: demo.subject, deletedAt: null },
    });

    const slaDueAt = new Date(Date.now() + demo.hoursAgoSla * 3600000);
    const data = {
      clientId: client.id,
      projectId: project?.id,
      assigneeId: demo.status === 'OPEN' ? null : assigneeId,
      description: demo.description,
      category: demo.category,
      priority: demo.priority,
      status: demo.status,
      assignedAt: demo.status === 'OPEN' ? null : new Date(),
      slaDueAt,
      escalatedAt: demo.escalate || demo.hoursAgoSla < 0 ? new Date() : null,
      resolvedAt: demo.status === 'RESOLVED' || demo.status === 'CLOSED' ? new Date() : null,
      updatedById: ownerId,
    };

    if (!ticket) {
      ticket = await tx.supportTicket.create({
        data: {
          tenantId,
          subject: demo.subject,
          createdById: ownerId,
          ...data,
        },
      });
      await tx.ticketEvent.create({
        data: {
          tenantId,
          ticketId: ticket.id,
          actorId: ownerId,
          action: 'created',
          toStatus: demo.status === 'OPEN' ? 'OPEN' : demo.status,
          note: 'Seeded help desk demo ticket',
          metadata: { seeded: true, category: demo.category },
        },
      });
    } else {
      await tx.supportTicket.update({
        where: { id: ticket.id },
        data,
      });
    }
  }
}
