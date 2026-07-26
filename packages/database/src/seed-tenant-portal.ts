import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Links the demo client user to a CRM account and seeds portal data (idempotent).
 */
export async function seedTenantPortal(
  tx: Tx,
  tenantId: string,
  ownerId?: string,
  clientUserId?: string,
): Promise<void> {
  if (!ownerId) return;

  const clientUser =
    (clientUserId ? await tx.user.findFirst({ where: { id: clientUserId, tenantId } }) : null) ??
    (await tx.user.findFirst({
      where: { tenantId, email: { equals: 'client@highlevel.local', mode: 'insensitive' } },
    }));

  const client = await tx.crmClient.findFirst({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  if (!client) return;

  // Bind demo portal login to the primary CRM client.
  if (clientUser?.email && client.email?.toLowerCase() !== clientUser.email.toLowerCase()) {
    await tx.crmClient.update({
      where: { id: client.id },
      data: { email: clientUser.email },
    });
  }

  if (clientUser) {
    await tx.clientUserAccess.upsert({
      where: {
        userId_clientId: {
          userId: clientUser.id,
          clientId: client.id,
        },
      },
      create: {
        tenantId,
        userId: clientUser.id,
        clientId: client.id,
      },
      update: {},
    });
  }

  const project = await tx.project.findFirst({
    where: { tenantId, clientId: client.id, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });

  if (clientUser && project) {
    const member = await tx.projectMember.findFirst({
      where: { tenantId, projectId: project.id, userId: clientUser.id, deletedAt: null },
    });
    if (!member) {
      await tx.projectMember.create({
        data: {
          tenantId,
          projectId: project.id,
          userId: clientUser.id,
          role: 'MEMBER',
          craft: 'ACCOUNT',
        },
      });
    }
  }

  const invoiceNumber = 'INV-PORTAL-001';
  const existingInvoice = await tx.invoice.findFirst({
    where: { tenantId, number: invoiceNumber, deletedAt: null },
  });
  if (!existingInvoice) {
    await tx.invoice.create({
      data: {
        tenantId,
        clientId: client.id,
        projectId: project?.id,
        number: invoiceNumber,
        status: 'SENT',
        amount: 2500,
        currency: 'USD',
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14),
        issuedAt: new Date(),
        notes: 'Monthly retainer — portal demo',
        createdById: ownerId,
        lineItems: {
          create: [
            {
              tenantId,
              description: 'Retainer — creative + social',
              quantity: 1,
              unitPrice: 2500,
              amount: 2500,
            },
          ],
        },
      },
    });
  }

  const paidNumber = 'INV-PORTAL-000';
  const existingPaid = await tx.invoice.findFirst({
    where: { tenantId, number: paidNumber, deletedAt: null },
  });
  if (!existingPaid) {
    await tx.invoice.create({
      data: {
        tenantId,
        clientId: client.id,
        projectId: project?.id,
        number: paidNumber,
        status: 'PAID',
        amount: 1800,
        currency: 'USD',
        dueDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20),
        issuedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
        paidAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10),
        notes: 'Prior month — paid',
        createdById: ownerId,
        lineItems: {
          create: [
            {
              tenantId,
              description: 'Launch campaign production',
              quantity: 1,
              unitPrice: 1800,
              amount: 1800,
            },
          ],
        },
      },
    });
  }

  const overdueNumber = 'INV-PORTAL-OVERDUE';
  const existingOverdue = await tx.invoice.findFirst({
    where: { tenantId, number: overdueNumber, deletedAt: null },
  });
  if (!existingOverdue) {
    await tx.invoice.create({
      data: {
        tenantId,
        clientId: client.id,
        projectId: project?.id,
        number: overdueNumber,
        status: 'SENT',
        amount: 900,
        currency: 'USD',
        dueDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12),
        issuedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 40),
        notes: 'Past-due creative hours — will sync to OVERDUE',
        createdById: ownerId,
        lineItems: {
          create: [
            {
              tenantId,
              description: 'Additional design hours',
              quantity: 6,
              unitPrice: 150,
              amount: 900,
            },
          ],
        },
      },
    });
  }

  // Extra AR across a few clients so Finance desk isn't a single-row demo.
  const moreClients = await tx.crmClient.findMany({
    where: { tenantId, deletedAt: null, id: { not: client.id } },
    orderBy: { createdAt: 'asc' },
    take: 3,
  });
  const extraInvoices = [
    {
      suffix: 'DRAFT',
      status: 'DRAFT' as const,
      amount: 4200,
      dueOffsetDays: 21,
      issuedOffsetDays: 0,
      description: 'Website redesign — phase 1',
      notes: 'Draft pending client PO',
    },
    {
      suffix: 'OPEN',
      status: 'SENT' as const,
      amount: 3200,
      dueOffsetDays: 10,
      issuedOffsetDays: 5,
      description: 'Social content retainer',
      notes: 'Awaiting payment',
    },
    {
      suffix: 'PAID-MTD',
      status: 'PAID' as const,
      amount: 2750,
      dueOffsetDays: -3,
      issuedOffsetDays: 18,
      paidOffsetDays: 2,
      description: 'Brand kit delivery',
      notes: 'Paid this month',
    },
  ];
  for (const [index, c] of moreClients.entries()) {
    const demo = extraInvoices[index];
    if (!demo) continue;
    const number = `INV-${c.name.slice(0, 4).toUpperCase().replace(/\s/g, '')}-${demo.suffix}`;
    const existing = await tx.invoice.findFirst({
      where: { tenantId, number, deletedAt: null },
    });
    if (existing) continue;
    const projectForClient = await tx.project.findFirst({
      where: { tenantId, clientId: c.id, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    await tx.invoice.create({
      data: {
        tenantId,
        clientId: c.id,
        projectId: projectForClient?.id,
        number,
        status: demo.status,
        amount: demo.amount,
        currency: 'USD',
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * demo.dueOffsetDays),
        issuedAt:
          demo.status === 'DRAFT'
            ? null
            : new Date(Date.now() - 1000 * 60 * 60 * 24 * demo.issuedOffsetDays),
        paidAt:
          demo.status === 'PAID' && demo.paidOffsetDays != null
            ? new Date(Date.now() - 1000 * 60 * 60 * 24 * demo.paidOffsetDays)
            : undefined,
        notes: demo.notes,
        createdById: ownerId,
        lineItems: {
          create: [
            {
              tenantId,
              description: demo.description,
              quantity: 1,
              unitPrice: demo.amount,
              amount: demo.amount,
            },
          ],
        },
      },
    });
  }

  let conversation = await tx.conversation.findFirst({
    where: { tenantId, clientId: client.id, subject: 'Account check-in', deletedAt: null },
  });
  if (!conversation) {
    conversation = await tx.conversation.create({
      data: {
        tenantId,
        clientId: client.id,
        staffUserId: ownerId,
        subject: 'Account check-in',
      },
    });
    await tx.message.create({
      data: {
        tenantId,
        conversationId: conversation.id,
        senderId: ownerId,
        body: 'Welcome to your client portal — ask us anything about deliverables or invoices.',
      },
    });
  }

  const meetingTitle = 'Monthly review (portal demo)';
  const existingMeeting = await tx.calendarEvent.findFirst({
    where: { tenantId, title: meetingTitle, deletedAt: null },
  });
  if (!existingMeeting) {
    const startsAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 5);
    startsAt.setHours(11, 0, 0, 0);
    await tx.calendarEvent.create({
      data: {
        tenantId,
        ownerId,
        clientId: client.id,
        projectId: project?.id,
        type: 'MEETING',
        title: meetingTitle,
        description: 'Review progress, approvals, and upcoming content.',
        startsAt,
        endsAt: new Date(startsAt.getTime() + 1000 * 60 * 45),
        sourceType: 'portal_seed',
      },
    });
  }

  const reportTitle = 'Weekly client report (portal demo)';
  const existingReport = await tx.generatedReport.findFirst({
    where: { tenantId, clientId: client.id, title: reportTitle },
  });
  if (!existingReport) {
    await tx.generatedReport.create({
      data: {
        tenantId,
        clientId: client.id,
        reportType: 'CLIENT_WEEKLY',
        title: reportTitle,
        format: 'JSON',
        payload: {
          note: 'Demo report for client portal',
          tasksDone: 3,
          deliverablesApproved: 1,
        },
      },
    });
  }
}
