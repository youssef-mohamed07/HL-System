import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { buildClientPptxBase64 } from '@hl/reports';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';
import {
  CADENCE_PRESETS,
  REPORT_TYPES,
  cadenceForCron,
  cronForCadence,
  isReportType,
  type CadenceKey,
  type ReportTypeKey,
} from './report-types';

type Period = { from?: Date; to?: Date };

@Injectable()
export class ReportsService {
  constructor(private readonly tenantContext: TenantContextService) {}

  meta(user: AuthenticatedUser) {
    const staff = !isExternalClient(user);
    return {
      types: REPORT_TYPES.filter((t) => staff || !t.staffOnly).map((t) => ({
        key: t.key,
        label: t.label,
        description: t.description,
        clientScoped: t.clientScoped,
      })),
      cadences: CADENCE_PRESETS.map((c) => ({ key: c.key, label: c.label, cron: c.cron })),
      formats: [
        { key: 'JSON', label: 'JSON' },
        { key: 'PPTX', label: 'PowerPoint' },
        { key: 'CSV', label: 'CSV' },
      ],
    };
  }

  private async scopedClientId(
    tx: any,
    user: AuthenticatedUser,
    tenantId: string,
    clientId?: string,
  ) {
    if (isExternalClient(user)) {
      const resolved = await resolveExternalClientId(tx, user, tenantId);
      if (clientId && resolved && clientId !== resolved) {
        throw new ForbiddenException('Cannot access another client');
      }
      return resolved ?? '__none__';
    }
    return clientId;
  }

  private parsePeriod(from?: string, to?: string): Period {
    return {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    };
  }

  private createdAtFilter(period: Period) {
    if (!period.from && !period.to) return undefined;
    return {
      ...(period.from ? { gte: period.from } : {}),
      ...(period.to ? { lte: period.to } : {}),
    };
  }

  async summary(
    user: AuthenticatedUser,
    opts: { clientId?: string; from?: string; to?: string } = {},
  ) {
    const tenantId = tenantIdOf(user);
    const period = this.parsePeriod(opts.from, opts.to);
    const createdAt = this.createdAtFilter(period);

    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scoped = await this.scopedClientId(tx, user, tenantId, opts.clientId);
      const projectWhere = { tenantId, deletedAt: null, ...(scoped ? { clientId: scoped } : {}) };
      const clientFilter = scoped ? { project: { clientId: scoped } } : {};
      const timeFilter = createdAt ? { createdAt } : {};

      const [
        tasksDone,
        tasksOpen,
        tasksOverdue,
        deliverablesApproved,
        approvalsWaiting,
        postsPublished,
        openTickets,
        upcomingTasks,
        projectsActive,
      ] = await Promise.all([
        tx.task.count({
          where: { tenantId, deletedAt: null, status: 'DONE', ...clientFilter, ...timeFilter },
        }),
        tx.task.count({
          where: {
            tenantId,
            deletedAt: null,
            status: { not: 'DONE' },
            ...clientFilter,
          },
        }),
        tx.task.count({
          where: {
            tenantId,
            deletedAt: null,
            status: { not: 'DONE' },
            dueDate: { lt: new Date() },
            ...clientFilter,
          },
        }),
        tx.deliverable.count({
          where: {
            tenantId,
            deletedAt: null,
            status: 'APPROVED',
            ...clientFilter,
            ...(createdAt ? { updatedAt: createdAt } : {}),
          },
        }),
        tx.deliverable.count({
          where: {
            tenantId,
            deletedAt: null,
            approvalStage: 'CLIENT_REVIEW',
            ...clientFilter,
          },
        }),
        tx.socialPost.count({
          where: {
            tenantId,
            deletedAt: null,
            status: 'PUBLISHED',
            ...clientFilter,
            ...(createdAt ? { publishedAt: createdAt } : {}),
          },
        }),
        tx.supportTicket.count({
          where: {
            tenantId,
            deletedAt: null,
            status: { in: ['OPEN', 'IN_PROGRESS', 'ASSIGNED', 'WAITING_ON_CLIENT'] },
            ...(scoped ? { clientId: scoped } : {}),
          },
        }),
        tx.task.findMany({
          where: {
            tenantId,
            deletedAt: null,
            dueDate: { gte: new Date() },
            status: { not: 'DONE' },
            ...clientFilter,
          },
          orderBy: { dueDate: 'asc' },
          take: 10,
          include: { project: { select: { name: true } } },
        }),
        tx.project.count({ where: { ...projectWhere, status: 'ACTIVE' } }),
      ]);

      let workloadMinutesByUser: any[] = [];

      if (!isExternalClient(user)) {
        const timeAgg = await tx.timeEntry.groupBy({
          by: ['userId'],
          where: { tenantId, deletedAt: null, ...(createdAt ? { workedAt: createdAt } : {}) },
          _sum: { minutes: true },
          orderBy: { userId: 'asc' },
          take: 20,
        });
        const users = await tx.user.findMany({
          where: { id: { in: timeAgg.map((t: { userId: string }) => t.userId) } },
          select: { id: true, firstName: true, lastName: true },
        });
        const byId = new Map(
          users.map((u: { id: string; firstName: string; lastName: string }) => [u.id, u]),
        );
        workloadMinutesByUser = timeAgg.map(
          (t: { userId: string; _sum: { minutes: number | null } }) => ({
            userId: t.userId,
            minutes: t._sum.minutes ?? 0,
            user: byId.get(t.userId) ?? null,
          }),
        );
      }

      let finance: {
        invoicesOpen: number;
        invoicesPaid: number;
        openAmount: number;
        paidAmount: number;
        currency: string;
      } | null = null;

      if (!isExternalClient(user) || scoped) {
        const invoices = await tx.invoice.findMany({
          where: {
            tenantId,
            deletedAt: null,
            ...(scoped ? { clientId: scoped } : {}),
            ...(createdAt ? { createdAt } : {}),
          },
          select: { status: true, amount: true, currency: true },
          take: 500,
        });
        const open = invoices.filter(
          (i: { status: string }) => i.status === 'SENT' || i.status === 'OVERDUE',
        );
        const paid = invoices.filter((i: { status: string }) => i.status === 'PAID');
        finance = {
          invoicesOpen: open.length,
          invoicesPaid: paid.length,
          openAmount: open.reduce(
            (sum: number, i: { amount: unknown }) => sum + Number(i.amount || 0),
            0,
          ),
          paidAmount: paid.reduce(
            (sum: number, i: { amount: unknown }) => sum + Number(i.amount || 0),
            0,
          ),
          currency: invoices[0]?.currency ?? 'USD',
        };
      }

      const payload = {
        period: {
          from: period.from?.toISOString() ?? null,
          to: period.to?.toISOString() ?? null,
        },
        tasksDone,
        tasksOpen,
        tasksOverdue,
        deliverablesApproved,
        approvalsWaiting,
        postsPublished,
        openTickets,
        upcomingMilestones: upcomingTasks.map(
          (t: {
            id: string;
            name: string;
            dueDate: Date | null;
            project?: { name?: string } | null;
          }) => ({
            id: t.id,
            name: t.name,
            dueDate: t.dueDate ? new Date(t.dueDate).toISOString() : null,
            project: t.project,
          }),
        ),
        workloadMinutesByUser,
        finance,
        projectsActive,
      };
      return sanitizeForClient(user, payload);
    });
  }

  private assertTypeAccess(user: AuthenticatedUser, reportType: ReportTypeKey) {
    const def = REPORT_TYPES.find((t) => t.key === reportType)!;
    if (def.staffOnly && isExternalClient(user)) {
      throw new ForbiddenException('Report type not available for clients');
    }
  }

  private buildCsv(summary: Record<string, unknown>): string {
    const rows: Array<[string, string]> = [
      ['tasksDone', String(summary.tasksDone ?? 0)],
      ['tasksOpen', String(summary.tasksOpen ?? 0)],
      ['tasksOverdue', String(summary.tasksOverdue ?? 0)],
      ['deliverablesApproved', String(summary.deliverablesApproved ?? 0)],
      ['approvalsWaiting', String(summary.approvalsWaiting ?? 0)],
      ['postsPublished', String(summary.postsPublished ?? 0)],
      ['openTickets', String(summary.openTickets ?? 0)],
      ['projectsActive', String(summary.projectsActive ?? 0)],
    ];
    const finance = summary.finance as
      { openAmount?: number; paidAmount?: number; currency?: string } | null | undefined;
    if (finance) {
      rows.push(['openAmount', String(finance.openAmount ?? 0)]);
      rows.push(['paidAmount', String(finance.paidAmount ?? 0)]);
      rows.push(['currency', String(finance.currency ?? 'USD')]);
    }
    return ['metric,value', ...rows.map(([k, v]) => `${k},${v}`)].join('\n');
  }

  private titleFor(reportType: ReportTypeKey, clientName?: string | null): string {
    const label = REPORT_TYPES.find((t) => t.key === reportType)?.label ?? reportType;
    return clientName ? `${label} — ${clientName}` : label;
  }

  async generate(
    user: AuthenticatedUser,
    dto: {
      clientId?: string;
      reportType?: string;
      format?: 'JSON' | 'PPTX' | 'CSV';
      from?: string;
      to?: string;
      scheduleId?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const reportType = (dto.reportType ?? 'CLIENT_WEEKLY') as ReportTypeKey;
    if (!isReportType(reportType)) {
      throw new BadRequestException('Invalid reportType');
    }
    this.assertTypeAccess(user, reportType);
    const format = dto.format ?? 'JSON';

    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scoped = await this.scopedClientId(tx, user, tenantId, dto.clientId);
      const def = REPORT_TYPES.find((t) => t.key === reportType)!;
      if (def.clientScoped && !scoped && !isExternalClient(user)) {
        // Internal types without client are OK; client-scoped types prefer a client.
      }
      if (def.clientScoped && isExternalClient(user) && (!scoped || scoped === '__none__')) {
        throw new BadRequestException('Unable to resolve client');
      }

      const clientId =
        scoped && scoped !== '__none__'
          ? scoped
          : dto.clientId && !isExternalClient(user)
            ? dto.clientId
            : null;

      if (def.clientScoped && !clientId && reportType === 'CLIENT_WEEKLY') {
        throw new BadRequestException('clientId is required for client reports');
      }

      const client = clientId
        ? await tx.crmClient.findFirst({ where: { id: clientId, tenantId } })
        : null;

      const summary = await this.summary(user, {
        clientId: clientId ?? undefined,
        from: dto.from,
        to: dto.to,
      });

      let payload: any = { reportType, ...summary };
      let fileUrl: string | null = null;

      if (reportType === 'INTERNAL_WORKLOAD') {
        payload = {
          reportType,
          period: summary.period,
          workloadMinutesByUser: summary.workloadMinutesByUser,
        };
      } else if (reportType === 'FINANCE_SNAPSHOT') {
        payload = { reportType, period: summary.period, finance: summary.finance };
      } else if (reportType === 'DELIVERY_PERFORMANCE') {
        payload = {
          reportType,
          period: summary.period,
          tasksOverdue: summary.tasksOverdue,
          approvalsWaiting: summary.approvalsWaiting,
          openTickets: summary.openTickets,
          tasksOpen: summary.tasksOpen,
          deliverablesApproved: summary.deliverablesApproved,
          postsPublished: summary.postsPublished,
          upcomingMilestones: summary.upcomingMilestones,
        };
      }

      if (format === 'PPTX') {
        const b64 = await buildClientPptxBase64({
          clientName: client?.name ?? 'Agency',
          summary: {
            tasksDone: summary.tasksDone,
            tasksOpen: summary.tasksOpen,
            deliverablesApproved: summary.deliverablesApproved,
            postsPublished: summary.postsPublished,
            openTickets: summary.openTickets,
            projectsActive: summary.projectsActive,
            upcomingMilestones: (summary.upcomingMilestones ?? []).map((m: any) => ({
              name: m.name,
              dueDate: m.dueDate,
              project: m.project ?? undefined,
            })),
          },
        });
        fileUrl = `data:application/vnd.openxmlformats-officedocument.presentationml.presentation;base64,${b64}`;
        payload = { ...payload, pptxBase64Length: b64.length };
      } else if (format === 'CSV') {
        const csv = this.buildCsv(summary as Record<string, unknown>);
        fileUrl = `data:text/csv;base64,${Buffer.from(csv, 'utf8').toString('base64')}`;
        payload = { ...payload, csvLines: csv.split('\n').length };
      }

      return tx.generatedReport.create({
        data: {
          tenantId,
          clientId: clientId ?? undefined,
          scheduleId: dto.scheduleId,
          reportType,
          title: this.titleFor(reportType, client?.name),
          payload,
          format,
          fileUrl,
        },
        include: { client: { select: { id: true, name: true } } },
      });
    });
  }

  /** @deprecated use generate */
  generateClientReport(
    user: AuthenticatedUser,
    clientId: string,
    format: 'JSON' | 'PPTX' = 'JSON',
  ) {
    return this.generate(user, { clientId, reportType: 'CLIENT_WEEKLY', format });
  }

  listGenerated(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scoped = await this.scopedClientId(tx, user, tenantId);
      const rows = await tx.generatedReport.findMany({
        where: {
          tenantId,
          ...(scoped ? { clientId: scoped } : {}),
          ...(isExternalClient(user)
            ? { reportType: { in: ['CLIENT_WEEKLY', 'DELIVERY_PERFORMANCE'] } }
            : {}),
        },
        include: {
          client: { select: { id: true, name: true } },
          schedule: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      return rows.map((r: any) => ({
        ...r,
        createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
        hasFile: Boolean(r.fileUrl),
      }));
    });
  }

  async getGenerated(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scoped = await this.scopedClientId(tx, user, tenantId);
      const row = await tx.generatedReport.findFirst({
        where: {
          id,
          tenantId,
          ...(scoped ? { clientId: scoped } : {}),
        },
        include: {
          client: { select: { id: true, name: true } },
          schedule: { select: { id: true, name: true } },
        },
      });
      if (!row) throw new NotFoundException('Report not found');
      if (
        isExternalClient(user) &&
        !['CLIENT_WEEKLY', 'DELIVERY_PERFORMANCE'].includes(row.reportType)
      ) {
        throw new ForbiddenException();
      }
      return {
        ...row,
        createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
        hasFile: Boolean(row.fileUrl),
      };
    });
  }

  async download(user: AuthenticatedUser, id: string) {
    const report = await this.getGenerated(user, id);
    if (!report.fileUrl && report.format === 'JSON') {
      const json = JSON.stringify(report.payload ?? {}, null, 2);
      return {
        id: report.id,
        title: report.title,
        format: 'JSON',
        fileUrl: `data:application/json;base64,${Buffer.from(json, 'utf8').toString('base64')}`,
        mimeType: 'application/json',
      };
    }
    if (!report.fileUrl) throw new NotFoundException('No file for this report');
    const mime =
      report.format === 'PPTX'
        ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        : report.format === 'CSV'
          ? 'text/csv'
          : 'application/octet-stream';
    return {
      id: report.id,
      title: report.title,
      format: report.format,
      fileUrl: report.fileUrl,
      mimeType: mime,
    };
  }

  listSchedules(user: AuthenticatedUser) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const rows = await tx.reportSchedule.findMany({
        where: { tenantId, deletedAt: null },
        include: {
          client: { select: { id: true, name: true } },
          _count: { select: { reports: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      return rows.map((r: any) => ({
        ...r,
        cadence: cadenceForCron(r.cron),
        createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
      }));
    });
  }

  createSchedule(
    user: AuthenticatedUser,
    dto: {
      name: string;
      reportType: string;
      clientId?: string;
      cadence?: CadenceKey | string;
      cron?: string;
      recipients?: string[];
      enabled?: boolean;
    },
  ) {
    if (isExternalClient(user)) throw new ForbiddenException();
    if (!isReportType(dto.reportType)) throw new BadRequestException('Invalid reportType');
    const tenantId = tenantIdOf(user);
    const cron = dto.cron ?? cronForCadence(dto.cadence ?? 'weekly');
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.reportSchedule.create({
        data: {
          tenantId,
          name: dto.name,
          reportType: dto.reportType,
          clientId: dto.clientId,
          cron,
          recipients: dto.recipients ?? [],
          enabled: dto.enabled ?? true,
          createdById: userIdOf(user),
        },
        include: { client: { select: { id: true, name: true } } },
      }),
    );
  }

  async updateSchedule(
    user: AuthenticatedUser,
    id: string,
    dto: {
      name?: string;
      reportType?: string;
      clientId?: string | null;
      cadence?: CadenceKey | string;
      cron?: string;
      recipients?: string[];
      enabled?: boolean;
    },
  ) {
    if (isExternalClient(user)) throw new ForbiddenException();
    if (dto.reportType && !isReportType(dto.reportType)) {
      throw new BadRequestException('Invalid reportType');
    }
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const existing = await tx.reportSchedule.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Schedule not found');
      const cron = dto.cron ?? (dto.cadence ? cronForCadence(dto.cadence) : undefined);
      return tx.reportSchedule.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.reportType !== undefined ? { reportType: dto.reportType } : {}),
          ...(dto.clientId !== undefined ? { clientId: dto.clientId } : {}),
          ...(cron !== undefined ? { cron } : {}),
          ...(dto.recipients !== undefined ? { recipients: dto.recipients } : {}),
          ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
        },
        include: { client: { select: { id: true, name: true } } },
      });
    });
  }

  async deleteSchedule(user: AuthenticatedUser, id: string) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const existing = await tx.reportSchedule.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Schedule not found');
      return tx.reportSchedule.update({
        where: { id },
        data: { deletedAt: new Date(), enabled: false },
      });
    });
  }

  async runSchedule(user: AuthenticatedUser, id: string) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    const schedule = await this.tenantContext.runWithContext(
      { tenantId, isPlatformAdmin: false },
      (tx) => tx.reportSchedule.findFirst({ where: { id, tenantId, deletedAt: null } }),
    );
    if (!schedule) throw new NotFoundException('Schedule not found');
    // Stub cron runner: generate immediately and attach scheduleId.
    return this.generate(user, {
      clientId: schedule.clientId ?? undefined,
      reportType: schedule.reportType,
      format: 'JSON',
      scheduleId: schedule.id,
    });
  }

  /** Cron tick stub — runs all enabled schedules for the tenant (manual/ops trigger). */
  async runDueSchedules(user: AuthenticatedUser) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    const schedules = await this.tenantContext.runWithContext(
      { tenantId, isPlatformAdmin: false },
      (tx) =>
        tx.reportSchedule.findMany({
          where: { tenantId, deletedAt: null, enabled: true },
          take: 20,
        }),
    );
    const results = [];
    for (const schedule of schedules) {
      results.push(
        await this.generate(user, {
          clientId: schedule.clientId ?? undefined,
          reportType: schedule.reportType,
          format: 'JSON',
          scheduleId: schedule.id,
        }),
      );
    }
    return { ran: results.length, reports: results };
  }
}
