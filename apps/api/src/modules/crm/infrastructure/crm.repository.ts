import { Injectable } from '@nestjs/common';
import { Prisma } from '@hl/database';
import { DEFAULT_CLIENT_FOLDERS, DEFAULT_PIPELINE_STAGES } from '@hl/shared';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { buildOrderBy } from '../../../common/utils/list';

const userSelect = { id: true, firstName: true, lastName: true, email: true } as const;
const contactSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  isPrimary: true,
} as const;
const meetingInclude = {
  client: { select: { id: true, name: true } },
  project: { select: { id: true, name: true } },
  attendees: {
    include: {
      user: { select: userSelect },
      contact: { select: contactSelect },
    },
  },
  createdBy: { select: userSelect },
} as const;

@Injectable()
export class CrmRepository {
  constructor(private readonly tenantContext: TenantContextService) {}

  // ─── Clients ───────────────────────────────────────────────
  listClients(
    tenantId: string,
    q: {
      page: number;
      limit: number;
      search?: string;
      sortBy: string;
      sortOrder: 'asc' | 'desc';
      status?: string;
      priority?: string;
      source?: string;
      accountManagerId?: string;
      businessUnitId?: string;
      tenantServiceId?: string;
      country?: string;
      city?: string;
      deletedOnly?: boolean;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmClientWhereInput = {
        tenantId,
        deletedAt: q.deletedOnly ? { not: null } : null,
        ...(q.status ? { status: q.status as never } : {}),
        ...(q.priority ? { priority: q.priority as never } : {}),
        ...(q.source ? { source: { contains: q.source, mode: 'insensitive' } } : {}),
        ...(q.accountManagerId ? { accountManagerId: q.accountManagerId } : {}),
        ...(q.businessUnitId ? { businessUnitId: q.businessUnitId } : {}),
        ...(q.tenantServiceId ? { tenantServiceId: q.tenantServiceId } : {}),
        ...(q.country ? { country: { contains: q.country, mode: 'insensitive' } } : {}),
        ...(q.city ? { city: { contains: q.city, mode: 'insensitive' } } : {}),
        ...(q.search
          ? {
              OR: [
                { name: { contains: q.search, mode: 'insensitive' } },
                { companyName: { contains: q.search, mode: 'insensitive' } },
                { email: { contains: q.search, mode: 'insensitive' } },
                { phone: { contains: q.search, mode: 'insensitive' } },
                { industry: { contains: q.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [items, total] = await Promise.all([
        tx.crmClient.findMany({
          where,
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          orderBy: buildOrderBy(q.sortBy, q.sortOrder, [
            'createdAt',
            'updatedAt',
            'name',
            'status',
            'priority',
          ]),
          include: {
            accountManager: { select: userSelect },
            businessUnit: { select: { id: true, name: true, key: true } },
            company: { select: { id: true, name: true } },
            _count: { select: { contacts: true, deals: true } },
          },
        }),
        tx.crmClient.count({ where }),
      ]);
      return { items, total };
    });
  }

  listClientsCursor(tenantId: string, q: { cursor?: string; limit: number; search?: string }) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmClientWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.search
          ? {
              OR: [
                { name: { contains: q.search, mode: 'insensitive' } },
                { companyName: { contains: q.search, mode: 'insensitive' } },
                { email: { contains: q.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const items = await tx.crmClient.findMany({
        where,
        take: q.limit + 1,
        ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
        orderBy: { createdAt: 'desc' },
        include: {
          accountManager: { select: userSelect },
          businessUnit: { select: { id: true, name: true, key: true } },
        },
      });
      return items;
    });
  }

  findClient(tenantId: string, id: string, includeDeleted = false) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmClient.findFirst({
        where: { id, tenantId, ...(includeDeleted ? {} : { deletedAt: null }) },
        include: {
          accountManager: { select: userSelect },
          businessUnit: { select: { id: true, name: true, key: true } },
          tenantService: { select: { id: true, name: true, key: true } },
          company: { select: { id: true, name: true, website: true } },
          contacts: {
            where: { deletedAt: null },
            orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          },
          _count: {
            select: { deals: true, meetings: true, notesList: true, files: true, contracts: true },
          },
        },
      }),
    );
  }

  createClient(tenantId: string, data: Prisma.CrmClientCreateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const client = await tx.crmClient.create({
        data,
        include: {
          accountManager: { select: userSelect },
          businessUnit: { select: { id: true, name: true, key: true } },
          company: { select: { id: true, name: true } },
        },
      });
      await tx.crmClientFolder.createMany({
        data: DEFAULT_CLIENT_FOLDERS.map((f) => ({
          tenantId,
          clientId: client.id,
          key: f.key as never,
          name: f.name,
        })),
      });
      return client;
    });
  }

  updateClient(tenantId: string, id: string, data: Prisma.CrmClientUpdateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmClient.update({
        where: { id },
        data,
        include: {
          accountManager: { select: userSelect },
          businessUnit: { select: { id: true, name: true, key: true } },
          company: { select: { id: true, name: true } },
        },
      }),
    );
  }

  softDeleteClients(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmClient.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }

  restoreClients(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmClient.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: { not: null } },
        data: { deletedAt: null, updatedById },
      }),
    );
  }

  exportClients(tenantId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmClient.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { name: 'asc' },
        include: {
          accountManager: { select: { firstName: true, lastName: true, email: true } },
          businessUnit: { select: { name: true } },
        },
      }),
    );
  }

  syncTags(
    tenantId: string,
    entityId: string,
    tagIds: string[],
    userId: string,
    entityType: 'CLIENT' | 'COMPANY' | 'DEAL' = 'CLIENT',
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      await tx.tagAssignment.updateMany({
        where: { tenantId, entityType, entityId, deletedAt: null },
        data: { deletedAt: new Date(), updatedById: userId },
      });
      for (const tagId of tagIds) {
        await tx.tagAssignment.upsert({
          where: {
            tenantId_tagId_entityType_entityId: { tenantId, tagId, entityType, entityId },
          },
          create: { tenantId, tagId, entityType, entityId },
          update: { deletedAt: null, updatedById: userId },
        });
      }
    });
  }

  syncLabels(
    tenantId: string,
    entityId: string,
    labelIds: string[],
    userId: string,
    entityType: 'CLIENT' | 'COMPANY' | 'DEAL' = 'CLIENT',
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      await tx.labelAssignment.updateMany({
        where: { tenantId, entityType, entityId, deletedAt: null },
        data: { deletedAt: new Date(), updatedById: userId },
      });
      for (const labelId of labelIds) {
        await tx.labelAssignment.upsert({
          where: {
            tenantId_labelId_entityType_entityId: { tenantId, labelId, entityType, entityId },
          },
          create: { tenantId, labelId, entityType, entityId },
          update: { deletedAt: null, updatedById: userId },
        });
      }
    });
  }

  // ─── Companies ─────────────────────────────────────────────
  listCompanies(
    tenantId: string,
    q: { page: number; limit: number; search?: string; sortBy: string; sortOrder: 'asc' | 'desc' },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmCompanyWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.search
          ? {
              OR: [
                { name: { contains: q.search, mode: 'insensitive' } },
                { industry: { contains: q.search, mode: 'insensitive' } },
                { email: { contains: q.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [items, total] = await Promise.all([
        tx.crmCompany.findMany({
          where,
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          orderBy: buildOrderBy(q.sortBy, q.sortOrder, ['createdAt', 'name', 'updatedAt']),
          include: { _count: { select: { clients: true } } },
        }),
        tx.crmCompany.count({ where }),
      ]);
      return { items, total };
    });
  }

  findCompany(tenantId: string, id: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmCompany.findFirst({ where: { id, tenantId, deletedAt: null } }),
    );
  }

  createCompany(tenantId: string, data: Prisma.CrmCompanyCreateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmCompany.create({ data }),
    );
  }

  updateCompany(tenantId: string, id: string, data: Prisma.CrmCompanyUpdateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmCompany.update({ where: { id }, data }),
    );
  }

  softDeleteCompanies(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmCompany.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }

  restoreCompanies(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmCompany.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: { not: null } },
        data: { deletedAt: null, updatedById },
      }),
    );
  }

  // ─── Contacts ──────────────────────────────────────────────
  listContacts(
    tenantId: string,
    q: {
      page: number;
      limit: number;
      search?: string;
      sortBy: string;
      sortOrder: 'asc' | 'desc';
      clientId?: string;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmContactWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.clientId ? { clientId: q.clientId } : {}),
        ...(q.search
          ? {
              OR: [
                { firstName: { contains: q.search, mode: 'insensitive' } },
                { lastName: { contains: q.search, mode: 'insensitive' } },
                { email: { contains: q.search, mode: 'insensitive' } },
                { jobTitle: { contains: q.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [items, total] = await Promise.all([
        tx.crmContact.findMany({
          where,
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          orderBy: buildOrderBy(q.sortBy, q.sortOrder, [
            'createdAt',
            'firstName',
            'lastName',
            'updatedAt',
          ]),
          include: { client: { select: { id: true, name: true } } },
        }),
        tx.crmContact.count({ where }),
      ]);
      return { items, total };
    });
  }

  findContact(tenantId: string, id: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmContact.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { client: { select: { id: true, name: true } } },
      }),
    );
  }

  createContact(
    tenantId: string,
    data: Prisma.CrmContactUncheckedCreateInput,
    isPrimary?: boolean,
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      if (isPrimary) {
        await tx.crmContact.updateMany({
          where: { tenantId, clientId: data.clientId, deletedAt: null, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.crmContact.create({
        data,
        include: { client: { select: { id: true, name: true } } },
      });
    });
  }

  updateContact(
    tenantId: string,
    id: string,
    clientId: string,
    data: Prisma.CrmContactUpdateInput,
    isPrimary?: boolean,
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      if (isPrimary) {
        await tx.crmContact.updateMany({
          where: { tenantId, clientId, deletedAt: null, isPrimary: true, NOT: { id } },
          data: { isPrimary: false },
        });
      }
      return tx.crmContact.update({
        where: { id },
        data,
        include: { client: { select: { id: true, name: true } } },
      });
    });
  }

  softDeleteContacts(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmContact.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }

  // ─── Pipeline ──────────────────────────────────────────────
  listStages(tenantId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmPipelineStage.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      }),
    );
  }

  ensureDefaultStages(tenantId: string, userId?: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const count = await tx.crmPipelineStage.count({ where: { tenantId, deletedAt: null } });
      if (count === 0) {
        await tx.crmPipelineStage.createMany({
          data: DEFAULT_PIPELINE_STAGES.map((s) => ({
            tenantId,
            key: s.key,
            name: s.name,
            probability: s.probability,
            sortOrder: s.sortOrder,
            color: s.color,
            isWon: s.isWon,
            isLost: s.isLost,
            createdById: userId,
            updatedById: userId,
          })),
        });
      }
      return tx.crmPipelineStage.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      });
    });
  }

  findStage(tenantId: string, id: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmPipelineStage.findFirst({ where: { id, tenantId, deletedAt: null } }),
    );
  }

  // ─── Deals ─────────────────────────────────────────────────
  listDeals(
    tenantId: string,
    q: {
      page: number;
      limit: number;
      search?: string;
      sortBy: string;
      sortOrder: 'asc' | 'desc';
      clientId?: string;
      stageId?: string;
      ownerId?: string;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmDealWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.clientId ? { clientId: q.clientId } : {}),
        ...(q.stageId ? { stageId: q.stageId } : {}),
        ...(q.ownerId ? { ownerId: q.ownerId } : {}),
        ...(q.search
          ? {
              OR: [
                { title: { contains: q.search, mode: 'insensitive' } },
                { notes: { contains: q.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [items, total] = await Promise.all([
        tx.crmDeal.findMany({
          where,
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          orderBy: buildOrderBy(q.sortBy, q.sortOrder, [
            'createdAt',
            'title',
            'amount',
            'expectedCloseDate',
            'updatedAt',
          ]),
          include: {
            client: { select: { id: true, name: true } },
            stage: true,
            owner: { select: userSelect },
          },
        }),
        tx.crmDeal.count({ where }),
      ]);
      return { items, total };
    });
  }

  board(tenantId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const stages = await tx.crmPipelineStage.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { sortOrder: 'asc' },
        include: {
          deals: {
            where: { deletedAt: null },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
            include: {
              client: { select: { id: true, name: true, companyName: true } },
              owner: { select: userSelect },
            },
          },
        },
      });
      return stages;
    });
  }

  findDeal(tenantId: string, id: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmDeal.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: {
          client: { select: { id: true, name: true } },
          stage: true,
          owner: { select: userSelect },
        },
      }),
    );
  }

  createDeal(tenantId: string, data: Prisma.CrmDealCreateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmDeal.create({
        data,
        include: {
          client: { select: { id: true, name: true } },
          stage: true,
          owner: { select: userSelect },
        },
      }),
    );
  }

  updateDeal(tenantId: string, id: string, data: Prisma.CrmDealUpdateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmDeal.update({
        where: { id },
        data,
        include: {
          client: { select: { id: true, name: true } },
          stage: true,
          owner: { select: userSelect },
        },
      }),
    );
  }

  softDeleteDeals(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmDeal.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }

  restoreDeals(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmDeal.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: { not: null } },
        data: { deletedAt: null, updatedById },
      }),
    );
  }

  // ─── Activities ────────────────────────────────────────────
  listActivities(
    tenantId: string,
    q: {
      page: number;
      limit: number;
      search?: string;
      sortBy: string;
      sortOrder: 'asc' | 'desc';
      clientId?: string;
      type?: string;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmActivityWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.clientId ? { clientId: q.clientId } : {}),
        ...(q.type ? { type: q.type as never } : {}),
        ...(q.search
          ? {
              OR: [
                { title: { contains: q.search, mode: 'insensitive' } },
                { body: { contains: q.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [items, total] = await Promise.all([
        tx.crmActivity.findMany({
          where,
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          orderBy: buildOrderBy(q.sortBy, q.sortOrder, ['occurredAt', 'createdAt', 'type']),
          include: {
            createdBy: { select: userSelect },
            client: { select: { id: true, name: true } },
          },
        }),
        tx.crmActivity.count({ where }),
      ]);
      return { items, total };
    });
  }

  listActivitiesCursor(tenantId: string, q: { cursor?: string; limit: number; clientId?: string }) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmActivityWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.clientId ? { clientId: q.clientId } : {}),
      };
      return tx.crmActivity.findMany({
        where,
        take: q.limit + 1,
        ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
        orderBy: { occurredAt: 'desc' },
        include: {
          createdBy: { select: userSelect },
          client: { select: { id: true, name: true } },
        },
      });
    });
  }

  createActivity(tenantId: string, data: Prisma.CrmActivityCreateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmActivity.create({
        data,
        include: {
          createdBy: { select: userSelect },
          client: { select: { id: true, name: true } },
        },
      }),
    );
  }

  // ─── Meetings ──────────────────────────────────────────────
  listMeetings(
    tenantId: string,
    q: {
      page: number;
      limit: number;
      search?: string;
      sortBy: string;
      sortOrder: 'asc' | 'desc';
      clientId?: string;
      upcoming?: boolean;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmMeetingWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.clientId ? { clientId: q.clientId } : {}),
        ...(q.upcoming ? { startsAt: { gte: new Date() }, outcome: 'SCHEDULED' } : {}),
        ...(q.search ? { title: { contains: q.search, mode: 'insensitive' } } : {}),
      };
      const [items, total] = await Promise.all([
        tx.crmMeeting.findMany({
          where,
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          orderBy: buildOrderBy(q.sortBy, q.sortOrder, ['startsAt', 'createdAt', 'title']),
          include: meetingInclude,
        }),
        tx.crmMeeting.count({ where }),
      ]);
      return { items, total };
    });
  }

  findMeeting(tenantId: string, id: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmMeeting.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: meetingInclude,
      }),
    );
  }

  createMeeting(
    tenantId: string,
    data: Prisma.CrmMeetingCreateInput,
    invitees: { userIds: string[]; contactIds: string[] },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const attendeeCreates = [
        ...invitees.userIds.map((userId) => ({ tenantId, userId })),
        ...invitees.contactIds.map((contactId) => ({ tenantId, contactId })),
      ];
      const meeting = await tx.crmMeeting.create({
        data: {
          ...data,
          attendees: attendeeCreates.length ? { create: attendeeCreates } : undefined,
        },
        include: meetingInclude,
      });
      await this.syncMeetingCalendarEvents(tx, tenantId, meeting);
      return meeting;
    });
  }

  updateMeeting(
    tenantId: string,
    id: string,
    data: Prisma.CrmMeetingUpdateInput,
    invitees?: { userIds: string[]; contactIds: string[] },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      if (invitees) {
        await tx.crmMeetingAttendee.deleteMany({ where: { meetingId: id, tenantId } });
        const rows = [
          ...invitees.userIds.map((userId) => ({ tenantId, meetingId: id, userId })),
          ...invitees.contactIds.map((contactId) => ({ tenantId, meetingId: id, contactId })),
        ];
        if (rows.length) {
          await tx.crmMeetingAttendee.createMany({ data: rows });
        }
      }
      const meeting = await tx.crmMeeting.update({
        where: { id },
        data,
        include: meetingInclude,
      });
      await this.syncMeetingCalendarEvents(tx, tenantId, meeting);
      return meeting;
    });
  }

  softDeleteMeetings(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const result = await tx.crmMeeting.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      });
      await tx.calendarEvent.updateMany({
        where: { tenantId, sourceType: 'CRM_MEETING', sourceId: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      return result;
    });
  }

  /** One calendar entry per internal invitee (+ client copy) so personal calendars stay in sync. */
  private async syncMeetingCalendarEvents(
    tx: Prisma.TransactionClient,
    tenantId: string,
    meeting: {
      id: string;
      title: string;
      notes: string | null;
      startsAt: Date;
      durationMin: number;
      clientId: string;
      projectId: string | null;
      conferenceUrl: string | null;
      conferenceProvider: string | null;
      createdById: string | null;
      attendees: Array<{ userId: string | null; contactId: string | null }>;
    },
  ) {
    await tx.calendarEvent.updateMany({
      where: { tenantId, sourceType: 'CRM_MEETING', sourceId: meeting.id, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    const endsAt = new Date(meeting.startsAt.getTime() + meeting.durationMin * 60_000);
    const description = [
      meeting.notes,
      meeting.conferenceUrl ? `Join: ${meeting.conferenceUrl}` : null,
    ]
      .filter(Boolean)
      .join('\n\n');

    const ownerIds = new Set<string>();
    if (meeting.createdById) ownerIds.add(meeting.createdById);
    for (const a of meeting.attendees) {
      if (a.userId) ownerIds.add(a.userId);
    }

    const metadata = {
      conferenceUrl: meeting.conferenceUrl,
      conferenceProvider: meeting.conferenceProvider,
      contactIds: meeting.attendees.map((a) => a.contactId).filter(Boolean),
    };

    const rows: Prisma.CalendarEventCreateManyInput[] = [...ownerIds].map((ownerId) => ({
      tenantId,
      ownerId,
      clientId: meeting.clientId,
      projectId: meeting.projectId,
      type: 'MEETING',
      title: meeting.title,
      description: description || null,
      startsAt: meeting.startsAt,
      endsAt,
      allDay: false,
      sourceType: 'CRM_MEETING',
      sourceId: meeting.id,
      metadata,
    }));

    const hasClientInvitees = meeting.attendees.some((a) => a.contactId);
    if (hasClientInvitees || rows.length === 0) {
      rows.push({
        tenantId,
        ownerId: null,
        clientId: meeting.clientId,
        projectId: meeting.projectId,
        type: 'MEETING',
        title: meeting.title,
        description: description || null,
        startsAt: meeting.startsAt,
        endsAt,
        allDay: false,
        sourceType: 'CRM_MEETING',
        sourceId: meeting.id,
        metadata: { ...metadata, clientFacing: true },
      });
    }

    if (rows.length) {
      await tx.calendarEvent.createMany({ data: rows });
    }
  }

  // ─── Notes ─────────────────────────────────────────────────
  listNotes(
    tenantId: string,
    q: {
      page: number;
      limit: number;
      search?: string;
      sortBy: string;
      sortOrder: 'asc' | 'desc';
      clientId?: string;
      pinned?: boolean;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmNoteWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.clientId ? { clientId: q.clientId } : {}),
        ...(q.pinned !== undefined ? { isPinned: q.pinned } : {}),
        ...(q.search
          ? {
              OR: [
                { title: { contains: q.search, mode: 'insensitive' } },
                { body: { contains: q.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [items, total] = await Promise.all([
        tx.crmNote.findMany({
          where,
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
          include: {
            createdBy: { select: userSelect },
            client: { select: { id: true, name: true } },
          },
        }),
        tx.crmNote.count({ where }),
      ]);
      return { items, total };
    });
  }

  findNote(tenantId: string, id: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmNote.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: {
          createdBy: { select: userSelect },
          client: { select: { id: true, name: true } },
        },
      }),
    );
  }

  createNote(tenantId: string, data: Prisma.CrmNoteCreateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmNote.create({
        data,
        include: {
          createdBy: { select: userSelect },
          client: { select: { id: true, name: true } },
        },
      }),
    );
  }

  updateNote(tenantId: string, id: string, data: Prisma.CrmNoteUpdateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmNote.update({
        where: { id },
        data,
        include: {
          createdBy: { select: userSelect },
          client: { select: { id: true, name: true } },
        },
      }),
    );
  }

  softDeleteNotes(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmNote.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }

  // ─── Files ─────────────────────────────────────────────────
  ensureFolders(tenantId: string, clientId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      for (const f of DEFAULT_CLIENT_FOLDERS) {
        await tx.crmClientFolder.upsert({
          where: {
            tenantId_clientId_key: { tenantId, clientId, key: f.key as never },
          },
          create: { tenantId, clientId, key: f.key as never, name: f.name },
          update: {},
        });
      }
      return tx.crmClientFolder.findMany({
        where: { tenantId, clientId, deletedAt: null },
        orderBy: { name: 'asc' },
      });
    });
  }

  listFiles(
    tenantId: string,
    q: {
      page: number;
      limit: number;
      search?: string;
      sortBy: string;
      sortOrder: 'asc' | 'desc';
      clientId?: string;
      folderId?: string;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmClientFileWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.clientId ? { clientId: q.clientId } : {}),
        ...(q.folderId ? { folderId: q.folderId } : {}),
        ...(q.search ? { fileName: { contains: q.search, mode: 'insensitive' } } : {}),
      };
      const [items, total] = await Promise.all([
        tx.crmClientFile.findMany({
          where,
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          orderBy: buildOrderBy(q.sortBy, q.sortOrder, [
            'createdAt',
            'fileName',
            'version',
            'updatedAt',
          ]),
          include: {
            folder: true,
            createdBy: { select: userSelect },
            versions: { where: { deletedAt: null }, orderBy: { version: 'desc' } },
          },
        }),
        tx.crmClientFile.count({ where }),
      ]);
      return {
        items: items.map((f) => ({ ...f, sizeBytes: f.sizeBytes.toString() })),
        total,
      };
    });
  }

  createFile(
    tenantId: string,
    data: {
      clientId: string;
      folderId?: string;
      fileName: string;
      mimeType: string;
      sizeBytes: bigint;
      objectKey: string;
      parentFileId?: string;
      userId: string;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      let version = 1;
      if (data.parentFileId) {
        const parent = await tx.crmClientFile.findFirst({
          where: { id: data.parentFileId, tenantId, deletedAt: null },
        });
        if (parent) version = parent.version + 1;
      }
      const file = await tx.crmClientFile.create({
        data: {
          tenantId,
          clientId: data.clientId,
          folderId: data.folderId,
          fileName: data.fileName,
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
          objectKey: data.objectKey,
          version,
          parentFileId: data.parentFileId,
          createdById: data.userId,
          updatedById: data.userId,
        },
        include: { folder: true, createdBy: { select: userSelect } },
      });
      return { ...file, sizeBytes: file.sizeBytes.toString() };
    });
  }

  softDeleteFiles(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmClientFile.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }

  // ─── Contracts ─────────────────────────────────────────────
  listContracts(
    tenantId: string,
    q: {
      page: number;
      limit: number;
      search?: string;
      sortBy: string;
      sortOrder: 'asc' | 'desc';
      clientId?: string;
      status?: string;
    },
  ) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const where: Prisma.CrmContractWhereInput = {
        tenantId,
        deletedAt: null,
        ...(q.clientId ? { clientId: q.clientId } : {}),
        ...(q.status ? { status: q.status as never } : {}),
        ...(q.search
          ? {
              OR: [
                { contractNumber: { contains: q.search, mode: 'insensitive' } },
                { title: { contains: q.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [items, total] = await Promise.all([
        tx.crmContract.findMany({
          where,
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          orderBy: buildOrderBy(q.sortBy, q.sortOrder, [
            'createdAt',
            'contractNumber',
            'startDate',
            'status',
            'updatedAt',
          ]),
          include: { client: { select: { id: true, name: true } } },
        }),
        tx.crmContract.count({ where }),
      ]);
      return { items, total };
    });
  }

  findContract(tenantId: string, id: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmContract.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { client: { select: { id: true, name: true } } },
      }),
    );
  }

  createContract(tenantId: string, data: Prisma.CrmContractCreateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmContract.create({
        data,
        include: { client: { select: { id: true, name: true } } },
      }),
    );
  }

  updateContract(tenantId: string, id: string, data: Prisma.CrmContractUpdateInput) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmContract.update({
        where: { id },
        data,
        include: { client: { select: { id: true, name: true } } },
      }),
    );
  }

  softDeleteContracts(tenantId: string, ids: string[], updatedById: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.crmContract.updateMany({
        where: { tenantId, id: { in: ids }, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }

  // ─── Dashboard ─────────────────────────────────────────────
  dashboard(tenantId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const [
        totalClients,
        activeClients,
        leads,
        stages,
        recentActivities,
        upcomingMeetings,
        openDeals,
      ] = await Promise.all([
        tx.crmClient.count({ where: { tenantId, deletedAt: null } }),
        tx.crmClient.count({ where: { tenantId, deletedAt: null, status: 'ACTIVE' } }),
        tx.crmClient.count({ where: { tenantId, deletedAt: null, status: 'LEAD' } }),
        tx.crmPipelineStage.findMany({ where: { tenantId, deletedAt: null } }),
        tx.crmActivity.findMany({
          where: { tenantId, deletedAt: null },
          orderBy: { occurredAt: 'desc' },
          take: 10,
          include: {
            client: { select: { id: true, name: true } },
            createdBy: { select: userSelect },
          },
        }),
        tx.crmMeeting.findMany({
          where: {
            tenantId,
            deletedAt: null,
            startsAt: { gte: new Date() },
            outcome: 'SCHEDULED',
          },
          orderBy: { startsAt: 'asc' },
          take: 10,
          include: { client: { select: { id: true, name: true } } },
        }),
        tx.crmDeal.findMany({
          where: { tenantId, deletedAt: null },
          include: { stage: true },
        }),
      ]);

      const wonStageIds = new Set(stages.filter((s) => s.isWon).map((s) => s.id));
      const lostStageIds = new Set(stages.filter((s) => s.isLost).map((s) => s.id));
      const wonDeals = openDeals.filter((d) => wonStageIds.has(d.stageId)).length;
      const lostDeals = openDeals.filter((d) => lostStageIds.has(d.stageId)).length;
      const revenueForecast = openDeals
        .filter((d) => !wonStageIds.has(d.stageId) && !lostStageIds.has(d.stageId))
        .reduce((sum, d) => sum + Number(d.amount) * (d.probability / 100), 0);

      return {
        totalClients,
        activeClients,
        leads,
        wonDeals,
        lostDeals,
        revenueForecast,
        recentActivities,
        upcomingMeetings,
      };
    });
  }
}
