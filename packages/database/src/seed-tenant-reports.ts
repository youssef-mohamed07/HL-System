import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Seeds report schedules + a delivery performance report (idempotent).
 */
export async function seedTenantReports(tx: Tx, tenantId: string, ownerId?: string): Promise<void> {
  if (!ownerId) return;

  const client = await tx.crmClient.findFirst({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });

  const weeklyName = 'Weekly client delivery';
  let weekly = await tx.reportSchedule.findFirst({
    where: { tenantId, name: weeklyName, deletedAt: null },
  });
  if (!weekly) {
    weekly = await tx.reportSchedule.create({
      data: {
        tenantId,
        clientId: client?.id,
        name: weeklyName,
        reportType: 'CLIENT_WEEKLY',
        cron: '0 9 * * 1',
        recipients: client?.email ? [client.email] : [],
        enabled: true,
        createdById: ownerId,
      },
    });
  }

  const financeName = 'Monthly finance snapshot';
  const existingFinance = await tx.reportSchedule.findFirst({
    where: { tenantId, name: financeName, deletedAt: null },
  });
  if (!existingFinance) {
    await tx.reportSchedule.create({
      data: {
        tenantId,
        clientId: client?.id,
        name: financeName,
        reportType: 'FINANCE_SNAPSHOT',
        cron: '0 9 1 * *',
        recipients: [],
        enabled: true,
        createdById: ownerId,
      },
    });
  }

  const workloadName = 'Internal workload (weekly)';
  const existingWorkload = await tx.reportSchedule.findFirst({
    where: { tenantId, name: workloadName, deletedAt: null },
  });
  if (!existingWorkload) {
    await tx.reportSchedule.create({
      data: {
        tenantId,
        name: workloadName,
        reportType: 'INTERNAL_WORKLOAD',
        cron: '0 9 * * 1',
        recipients: [],
        enabled: false,
        createdById: ownerId,
      },
    });
  }

  const perfTitle = 'Delivery performance (seed)';
  const existingPerf = await tx.generatedReport.findFirst({
    where: { tenantId, title: perfTitle },
  });
  if (!existingPerf && client) {
    await tx.generatedReport.create({
      data: {
        tenantId,
        clientId: client.id,
        scheduleId: weekly.id,
        reportType: 'DELIVERY_PERFORMANCE',
        title: perfTitle,
        format: 'JSON',
        payload: {
          note: 'Demo delivery performance report',
          tasksOverdue: 1,
          approvalsWaiting: 0,
          openTickets: 4,
        },
      },
    });
  }
}
