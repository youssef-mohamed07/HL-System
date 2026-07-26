import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { buildCursorPaginatedResult, buildPaginatedResult, ErrorCodes } from '@hl/shared';
import { requireTenantId } from '../../../common/utils/tenant';
import { normalizeListQuery } from '../../../common/utils/list';
import { CrmRepository } from '../infrastructure/crm.repository';
import { CrmActivityService } from '../shared/crm-activity.service';
import type {
  ActivityListQueryDto,
  ClientListQueryDto,
  ContactListQueryDto,
  ContractListQueryDto,
  CreateActivityDto,
  CreateClientDto,
  CreateCompanyDto,
  CreateContactDto,
  CreateContractDto,
  CreateDealDto,
  CreateFileDto,
  CreateMeetingDto,
  CreateNoteDto,
  CursorQueryDto,
  DealListQueryDto,
  FileListQueryDto,
  MeetingListQueryDto,
  MoveDealDto,
  NoteListQueryDto,
  UpdateClientDto,
  UpdateCompanyDto,
  UpdateContactDto,
  UpdateContractDto,
  UpdateDealDto,
  UpdateMeetingDto,
  UpdateNoteDto,
} from '../presentation/dto/crm.dto';
import type { ListQueryDto } from '../../../common/dto/list-query.dto';

function isUniqueViolation(error: unknown) {
  return (
    typeof error === 'object' &&
    error &&
    'code' in error &&
    (error as { code: string }).code === 'P2002'
  );
}

function randomCode(len: number) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

/** Auto-generate conference links (OAuth adapters may replace these later). */
function buildConferenceLink(
  provider?: string | null,
  existingUrl?: string | null,
): { conferenceProvider: string | null; conferenceUrl: string | null } {
  if (!provider || provider === 'NONE') {
    return { conferenceProvider: null, conferenceUrl: existingUrl ?? null };
  }
  if (existingUrl?.trim()) {
    return { conferenceProvider: provider, conferenceUrl: existingUrl.trim() };
  }
  if (provider === 'ZOOM') {
    return {
      conferenceProvider: 'ZOOM',
      conferenceUrl: `https://zoom.us/j/${Math.floor(100_000_0000 + Math.random() * 8_000_000_000)}`,
    };
  }
  if (provider === 'GOOGLE_MEET') {
    return {
      conferenceProvider: 'GOOGLE_MEET',
      conferenceUrl: `https://meet.google.com/${randomCode(3)}-${randomCode(4)}-${randomCode(3)}`,
    };
  }
  if (provider === 'TEAMS') {
    return {
      conferenceProvider: 'TEAMS',
      conferenceUrl: `https://teams.microsoft.com/l/meetup-join/19%3ameeting_${randomCode(32)}%40thread.v2/0`,
    };
  }
  return { conferenceProvider: provider, conferenceUrl: existingUrl ?? null };
}

@Injectable()
export class CrmService {
  constructor(
    private readonly repo: CrmRepository,
    private readonly activities: CrmActivityService,
  ) {}

  // Clients
  async listClients(user: AuthenticatedUser, query: ClientListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listClients(tenantId, {
      ...q,
      status: query.status,
      priority: query.priority,
      source: query.source,
      accountManagerId: query.accountManagerId,
      businessUnitId: query.businessUnitId,
      tenantServiceId: query.tenantServiceId,
      country: query.country,
      city: query.city,
    });
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async listClientsCursor(user: AuthenticatedUser, query: CursorQueryDto & { search?: string }) {
    const tenantId = requireTenantId(user);
    const limit = query.limit ?? 20;
    const items = await this.repo.listClientsCursor(tenantId, {
      cursor: query.cursor,
      limit,
      search: query.search,
    });
    return buildCursorPaginatedResult(items, limit);
  }

  async listTrashClients(user: AuthenticatedUser, query: ListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listClients(tenantId, { ...q, deletedOnly: true });
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async getClient(user: AuthenticatedUser, id: string) {
    const tenantId = requireTenantId(user);
    const item = await this.repo.findClient(tenantId, id);
    if (!item)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Client not found' });
    return item;
  }

  async createClient(user: AuthenticatedUser, dto: CreateClientDto) {
    const tenantId = requireTenantId(user);
    const { tagIds, labelIds, ...fields } = dto;
    const client = await this.repo.createClient(tenantId, {
      name: fields.name,
      companyName: fields.companyName,
      logoUrl: fields.logoUrl,
      industry: fields.industry,
      website: fields.website,
      email: fields.email,
      phone: fields.phone,
      mobile: fields.mobile,
      country: fields.country,
      city: fields.city,
      timezone: fields.timezone ?? 'UTC',
      taxNumber: fields.taxNumber,
      commercialRegistration: fields.commercialRegistration,
      address: fields.address,
      status: (fields.status as never) ?? 'LEAD',
      priority: (fields.priority as never) ?? 'MEDIUM',
      source: fields.source,
      notes: fields.notes,
      workspaceId: fields.workspaceId,
      tenant: { connect: { id: tenantId } },
      company: fields.companyId ? { connect: { id: fields.companyId } } : undefined,
      accountManager: fields.accountManagerId
        ? { connect: { id: fields.accountManagerId } }
        : undefined,
      businessUnit: fields.businessUnitId ? { connect: { id: fields.businessUnitId } } : undefined,
      tenantService: fields.tenantServiceId
        ? { connect: { id: fields.tenantServiceId } }
        : undefined,
      createdBy: { connect: { id: user.id } },
      updatedBy: { connect: { id: user.id } },
    });
    if (tagIds?.length) await this.repo.syncTags(tenantId, client.id, tagIds, user.id);
    if (labelIds?.length) await this.repo.syncLabels(tenantId, client.id, labelIds, user.id);
    await this.activities.log(tenantId, {
      clientId: client.id,
      type: 'OTHER',
      title: 'Client created',
      body: client.name,
      userId: user.id,
    });
    return client;
  }

  async updateClient(user: AuthenticatedUser, id: string, dto: UpdateClientDto) {
    const existing = await this.getClient(user, id);
    const tenantId = requireTenantId(user);
    const { tagIds, labelIds, ...fields } = dto;
    const client = await this.repo.updateClient(tenantId, id, {
      ...(fields.name !== undefined ? { name: fields.name } : {}),
      ...(fields.companyName !== undefined ? { companyName: fields.companyName } : {}),
      ...(fields.logoUrl !== undefined ? { logoUrl: fields.logoUrl } : {}),
      ...(fields.industry !== undefined ? { industry: fields.industry } : {}),
      ...(fields.website !== undefined ? { website: fields.website } : {}),
      ...(fields.email !== undefined ? { email: fields.email } : {}),
      ...(fields.phone !== undefined ? { phone: fields.phone } : {}),
      ...(fields.mobile !== undefined ? { mobile: fields.mobile } : {}),
      ...(fields.country !== undefined ? { country: fields.country } : {}),
      ...(fields.city !== undefined ? { city: fields.city } : {}),
      ...(fields.timezone !== undefined ? { timezone: fields.timezone } : {}),
      ...(fields.taxNumber !== undefined ? { taxNumber: fields.taxNumber } : {}),
      ...(fields.commercialRegistration !== undefined
        ? { commercialRegistration: fields.commercialRegistration }
        : {}),
      ...(fields.address !== undefined ? { address: fields.address } : {}),
      ...(fields.status !== undefined ? { status: fields.status as never } : {}),
      ...(fields.priority !== undefined ? { priority: fields.priority as never } : {}),
      ...(fields.source !== undefined ? { source: fields.source } : {}),
      ...(fields.notes !== undefined ? { notes: fields.notes } : {}),
      ...(fields.workspaceId !== undefined ? { workspaceId: fields.workspaceId } : {}),
      ...(fields.companyId !== undefined
        ? fields.companyId
          ? { company: { connect: { id: fields.companyId } } }
          : { company: { disconnect: true } }
        : {}),
      ...(fields.accountManagerId !== undefined
        ? fields.accountManagerId
          ? { accountManager: { connect: { id: fields.accountManagerId } } }
          : { accountManager: { disconnect: true } }
        : {}),
      ...(fields.businessUnitId !== undefined
        ? fields.businessUnitId
          ? { businessUnit: { connect: { id: fields.businessUnitId } } }
          : { businessUnit: { disconnect: true } }
        : {}),
      ...(fields.tenantServiceId !== undefined
        ? fields.tenantServiceId
          ? { tenantService: { connect: { id: fields.tenantServiceId } } }
          : { tenantService: { disconnect: true } }
        : {}),
      updatedBy: { connect: { id: user.id } },
    });
    if (tagIds) await this.repo.syncTags(tenantId, id, tagIds, user.id);
    if (labelIds) await this.repo.syncLabels(tenantId, id, labelIds, user.id);
    if (fields.status && fields.status !== existing.status) {
      await this.activities.log(tenantId, {
        clientId: id,
        type: 'STATUS_CHANGE',
        title: `Status changed to ${fields.status}`,
        body: `From ${existing.status} to ${fields.status}`,
        metadata: { from: existing.status, to: fields.status },
        userId: user.id,
      });
    }
    return client;
  }

  async bulkDeleteClients(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.softDeleteClients(tenantId, ids, user.id);
    return { deleted: result.count };
  }

  async restoreClients(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.restoreClients(tenantId, ids, user.id);
    return { restored: result.count };
  }

  async exportClientsCsv(user: AuthenticatedUser) {
    const tenantId = requireTenantId(user);
    const rows = await this.repo.exportClients(tenantId);
    const header = [
      'id',
      'name',
      'companyName',
      'email',
      'phone',
      'status',
      'priority',
      'source',
      'country',
      'city',
      'accountManager',
      'businessUnit',
      'createdAt',
    ];
    const lines = [header.join(',')];
    for (const r of rows) {
      const am = r.accountManager
        ? `${r.accountManager.firstName} ${r.accountManager.lastName}`
        : '';
      const vals = [
        r.id,
        r.name,
        r.companyName ?? '',
        r.email ?? '',
        r.phone ?? '',
        r.status,
        r.priority,
        r.source ?? '',
        r.country ?? '',
        r.city ?? '',
        am,
        r.businessUnit?.name ?? '',
        r.createdAt.toISOString(),
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
      lines.push(vals.join(','));
    }
    return lines.join('\n');
  }

  // Companies
  async listCompanies(user: AuthenticatedUser, query: ListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listCompanies(tenantId, q);
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async getCompany(user: AuthenticatedUser, id: string) {
    const tenantId = requireTenantId(user);
    const item = await this.repo.findCompany(tenantId, id);
    if (!item)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Company not found' });
    return item;
  }

  async createCompany(user: AuthenticatedUser, dto: CreateCompanyDto) {
    const tenantId = requireTenantId(user);
    return this.repo.createCompany(tenantId, {
      ...dto,
      tenant: { connect: { id: tenantId } },
      createdBy: { connect: { id: user.id } },
      updatedBy: { connect: { id: user.id } },
    });
  }

  async updateCompany(user: AuthenticatedUser, id: string, dto: UpdateCompanyDto) {
    await this.getCompany(user, id);
    const tenantId = requireTenantId(user);
    return this.repo.updateCompany(tenantId, id, {
      ...dto,
      updatedBy: { connect: { id: user.id } },
    });
  }

  async bulkDeleteCompanies(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.softDeleteCompanies(tenantId, ids, user.id);
    return { deleted: result.count };
  }

  async restoreCompanies(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.restoreCompanies(tenantId, ids, user.id);
    return { restored: result.count };
  }

  // Contacts
  async listContacts(user: AuthenticatedUser, query: ContactListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listContacts(tenantId, {
      ...q,
      clientId: query.clientId,
    });
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async getContact(user: AuthenticatedUser, id: string) {
    const tenantId = requireTenantId(user);
    const item = await this.repo.findContact(tenantId, id);
    if (!item)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Contact not found' });
    return item;
  }

  async createContact(user: AuthenticatedUser, dto: CreateContactDto) {
    const tenantId = requireTenantId(user);
    await this.getClient(user, dto.clientId);
    return this.repo.createContact(
      tenantId,
      {
        tenantId,
        clientId: dto.clientId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        jobTitle: dto.jobTitle,
        email: dto.email,
        phone: dto.phone,
        whatsapp: dto.whatsapp,
        linkedIn: dto.linkedIn,
        birthday: dto.birthday ? new Date(dto.birthday) : undefined,
        notes: dto.notes,
        isPrimary: dto.isPrimary ?? false,
        createdById: user.id,
        updatedById: user.id,
      },
      dto.isPrimary,
    );
  }

  async updateContact(user: AuthenticatedUser, id: string, dto: UpdateContactDto) {
    const existing = await this.getContact(user, id);
    const tenantId = requireTenantId(user);
    return this.repo.updateContact(
      tenantId,
      id,
      existing.clientId,
      {
        ...(dto.firstName !== undefined ? { firstName: dto.firstName } : {}),
        ...(dto.lastName !== undefined ? { lastName: dto.lastName } : {}),
        ...(dto.jobTitle !== undefined ? { jobTitle: dto.jobTitle } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.whatsapp !== undefined ? { whatsapp: dto.whatsapp } : {}),
        ...(dto.linkedIn !== undefined ? { linkedIn: dto.linkedIn } : {}),
        ...(dto.birthday !== undefined
          ? { birthday: dto.birthday ? new Date(dto.birthday) : null }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.isPrimary !== undefined ? { isPrimary: dto.isPrimary } : {}),
        updatedBy: { connect: { id: user.id } },
      },
      dto.isPrimary,
    );
  }

  async bulkDeleteContacts(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.softDeleteContacts(tenantId, ids, user.id);
    return { deleted: result.count };
  }

  // Pipeline / Deals
  async listStages(user: AuthenticatedUser) {
    const tenantId = requireTenantId(user);
    return this.repo.ensureDefaultStages(tenantId, user.id);
  }

  async ensureStages(user: AuthenticatedUser) {
    return this.listStages(user);
  }

  async listDeals(user: AuthenticatedUser, query: DealListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listDeals(tenantId, {
      ...q,
      clientId: query.clientId,
      stageId: query.stageId,
      ownerId: query.ownerId,
    });
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async board(user: AuthenticatedUser) {
    const tenantId = requireTenantId(user);
    await this.repo.ensureDefaultStages(tenantId, user.id);
    return this.repo.board(tenantId);
  }

  async getDeal(user: AuthenticatedUser, id: string) {
    const tenantId = requireTenantId(user);
    const item = await this.repo.findDeal(tenantId, id);
    if (!item)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Deal not found' });
    return item;
  }

  async createDeal(user: AuthenticatedUser, dto: CreateDealDto) {
    const tenantId = requireTenantId(user);
    await this.getClient(user, dto.clientId);
    const stage = await this.repo.findStage(tenantId, dto.stageId);
    if (!stage)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Stage not found' });
    const deal = await this.repo.createDeal(tenantId, {
      title: dto.title,
      amount: dto.amount ?? 0,
      currency: dto.currency ?? 'USD',
      probability: dto.probability ?? stage.probability,
      expectedCloseDate: dto.expectedCloseDate ? new Date(dto.expectedCloseDate) : undefined,
      sortOrder: dto.sortOrder ?? 0,
      notes: dto.notes,
      tenant: { connect: { id: tenantId } },
      client: { connect: { id: dto.clientId } },
      stage: { connect: { id: dto.stageId } },
      owner: dto.ownerId ? { connect: { id: dto.ownerId } } : { connect: { id: user.id } },
      createdBy: { connect: { id: user.id } },
      updatedBy: { connect: { id: user.id } },
    });
    await this.activities.log(tenantId, {
      clientId: dto.clientId,
      dealId: deal.id,
      type: 'OTHER',
      title: `Deal created: ${deal.title}`,
      userId: user.id,
    });
    return deal;
  }

  async updateDeal(user: AuthenticatedUser, id: string, dto: UpdateDealDto) {
    const existing = await this.getDeal(user, id);
    const tenantId = requireTenantId(user);
    return this.repo.updateDeal(tenantId, id, {
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
      ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
      ...(dto.probability !== undefined ? { probability: dto.probability } : {}),
      ...(dto.expectedCloseDate !== undefined
        ? { expectedCloseDate: dto.expectedCloseDate ? new Date(dto.expectedCloseDate) : null }
        : {}),
      ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      ...(dto.stageId ? { stage: { connect: { id: dto.stageId } } } : {}),
      ...(dto.ownerId !== undefined
        ? dto.ownerId
          ? { owner: { connect: { id: dto.ownerId } } }
          : { owner: { disconnect: true } }
        : {}),
      updatedBy: { connect: { id: user.id } },
    });
  }

  async moveDeal(user: AuthenticatedUser, id: string, dto: MoveDealDto) {
    const existing = await this.getDeal(user, id);
    const tenantId = requireTenantId(user);
    const stage = await this.repo.findStage(tenantId, dto.stageId);
    if (!stage)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Stage not found' });
    const deal = await this.repo.updateDeal(tenantId, id, {
      stage: { connect: { id: dto.stageId } },
      ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      probability: dto.probability ?? stage.probability,
      updatedBy: { connect: { id: user.id } },
    });
    if (existing.stageId !== dto.stageId) {
      await this.activities.log(tenantId, {
        clientId: existing.clientId,
        dealId: id,
        type: 'STATUS_CHANGE',
        title: `Deal moved to ${stage.name}`,
        metadata: { fromStageId: existing.stageId, toStageId: dto.stageId },
        userId: user.id,
      });
    }
    return deal;
  }

  async bulkDeleteDeals(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.softDeleteDeals(tenantId, ids, user.id);
    return { deleted: result.count };
  }

  async restoreDeals(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.restoreDeals(tenantId, ids, user.id);
    return { restored: result.count };
  }

  // Activities
  async listActivities(user: AuthenticatedUser, query: ActivityListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listActivities(tenantId, {
      ...q,
      clientId: query.clientId,
      type: query.type,
    });
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async listActivitiesCursor(
    user: AuthenticatedUser,
    query: CursorQueryDto & { clientId?: string },
  ) {
    const tenantId = requireTenantId(user);
    const limit = query.limit ?? 20;
    const items = await this.repo.listActivitiesCursor(tenantId, {
      cursor: query.cursor,
      limit,
      clientId: query.clientId,
    });
    return buildCursorPaginatedResult(items, limit);
  }

  async createActivity(user: AuthenticatedUser, dto: CreateActivityDto) {
    const tenantId = requireTenantId(user);
    await this.getClient(user, dto.clientId);
    return this.repo.createActivity(tenantId, {
      type: dto.type as never,
      title: dto.title,
      body: dto.body,
      metadata: (dto.metadata as never) ?? {},
      occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : new Date(),
      tenant: { connect: { id: tenantId } },
      client: { connect: { id: dto.clientId } },
      deal: dto.dealId ? { connect: { id: dto.dealId } } : undefined,
      createdBy: { connect: { id: user.id } },
      updatedBy: { connect: { id: user.id } },
    });
  }

  // Meetings
  async listMeetings(user: AuthenticatedUser, query: MeetingListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listMeetings(tenantId, {
      ...q,
      clientId: query.clientId,
      upcoming: query.upcoming,
    });
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async getMeeting(user: AuthenticatedUser, id: string) {
    const tenantId = requireTenantId(user);
    const item = await this.repo.findMeeting(tenantId, id);
    if (!item)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Meeting not found' });
    return item;
  }

  async createMeeting(user: AuthenticatedUser, dto: CreateMeetingDto) {
    const tenantId = requireTenantId(user);
    await this.getClient(user, dto.clientId);
    const conference = buildConferenceLink(dto.conferenceProvider, dto.conferenceUrl);
    const userIds = Array.from(new Set([user.id, ...(dto.attendeeIds ?? [])]));
    const contactIds = Array.from(new Set(dto.contactIds ?? []));
    const meeting = await this.repo.createMeeting(
      tenantId,
      {
        title: dto.title,
        startsAt: new Date(dto.startsAt),
        durationMin: dto.durationMin ?? 30,
        notes: dto.notes,
        followUpAt: dto.followUpAt ? new Date(dto.followUpAt) : undefined,
        outcome: (dto.outcome as never) ?? 'SCHEDULED',
        conferenceProvider: conference.conferenceProvider,
        conferenceUrl: conference.conferenceUrl,
        tenant: { connect: { id: tenantId } },
        client: { connect: { id: dto.clientId } },
        ...(dto.projectId ? { project: { connect: { id: dto.projectId } } } : {}),
        createdBy: { connect: { id: user.id } },
        updatedBy: { connect: { id: user.id } },
      },
      { userIds, contactIds },
    );
    await this.activities.log(tenantId, {
      clientId: dto.clientId,
      type: 'MEETING',
      title: `Meeting: ${meeting.title}`,
      body: meeting.notes,
      metadata: {
        meetingId: meeting.id,
        startsAt: meeting.startsAt,
        conferenceProvider: meeting.conferenceProvider,
        conferenceUrl: meeting.conferenceUrl,
        projectId: meeting.projectId,
      },
      userId: user.id,
      occurredAt: meeting.startsAt,
    });
    return meeting;
  }

  async updateMeeting(user: AuthenticatedUser, id: string, dto: UpdateMeetingDto) {
    const existing = await this.getMeeting(user, id);
    const tenantId = requireTenantId(user);
    const conference =
      dto.conferenceProvider !== undefined || dto.conferenceUrl !== undefined
        ? buildConferenceLink(
            dto.conferenceProvider === null
              ? 'NONE'
              : (dto.conferenceProvider ?? existing.conferenceProvider),
            dto.conferenceUrl === undefined ? existing.conferenceUrl : dto.conferenceUrl,
          )
        : null;
    const invitees =
      dto.attendeeIds !== undefined || dto.contactIds !== undefined
        ? {
            userIds: Array.from(new Set(dto.attendeeIds ?? [])),
            contactIds: Array.from(new Set(dto.contactIds ?? [])),
          }
        : undefined;
    return this.repo.updateMeeting(
      tenantId,
      id,
      {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.startsAt !== undefined ? { startsAt: new Date(dto.startsAt) } : {}),
        ...(dto.durationMin !== undefined ? { durationMin: dto.durationMin } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.followUpAt !== undefined
          ? { followUpAt: dto.followUpAt ? new Date(dto.followUpAt) : null }
          : {}),
        ...(dto.outcome !== undefined ? { outcome: dto.outcome as never } : {}),
        ...(dto.projectId !== undefined
          ? dto.projectId
            ? { project: { connect: { id: dto.projectId } } }
            : { project: { disconnect: true } }
          : {}),
        ...(conference
          ? {
              conferenceProvider: conference.conferenceProvider,
              conferenceUrl: conference.conferenceUrl,
            }
          : {}),
        updatedBy: { connect: { id: user.id } },
      },
      invitees,
    );
  }

  async bulkDeleteMeetings(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.softDeleteMeetings(tenantId, ids, user.id);
    return { deleted: result.count };
  }

  // Notes
  async listNotes(user: AuthenticatedUser, query: NoteListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listNotes(tenantId, {
      ...q,
      clientId: query.clientId,
      pinned: query.pinned,
    });
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async getNote(user: AuthenticatedUser, id: string) {
    const tenantId = requireTenantId(user);
    const item = await this.repo.findNote(tenantId, id);
    if (!item)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Note not found' });
    return item;
  }

  async createNote(user: AuthenticatedUser, dto: CreateNoteDto) {
    const tenantId = requireTenantId(user);
    await this.getClient(user, dto.clientId);
    const note = await this.repo.createNote(tenantId, {
      title: dto.title,
      body: dto.body,
      isPinned: dto.isPinned ?? false,
      mentions: (dto.mentions as never) ?? [],
      attachments: (dto.attachments as never) ?? [],
      tenant: { connect: { id: tenantId } },
      client: { connect: { id: dto.clientId } },
      createdBy: { connect: { id: user.id } },
      updatedBy: { connect: { id: user.id } },
    });
    await this.activities.log(tenantId, {
      clientId: dto.clientId,
      type: 'NOTE',
      title: dto.title ? `Note: ${dto.title}` : 'Note added',
      body: dto.body.slice(0, 280),
      metadata: { noteId: note.id },
      userId: user.id,
    });
    return note;
  }

  async updateNote(user: AuthenticatedUser, id: string, dto: UpdateNoteDto) {
    await this.getNote(user, id);
    const tenantId = requireTenantId(user);
    return this.repo.updateNote(tenantId, id, {
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.body !== undefined ? { body: dto.body } : {}),
      ...(dto.isPinned !== undefined ? { isPinned: dto.isPinned } : {}),
      ...(dto.mentions !== undefined ? { mentions: dto.mentions as never } : {}),
      ...(dto.attachments !== undefined ? { attachments: dto.attachments as never } : {}),
      updatedBy: { connect: { id: user.id } },
    });
  }

  async bulkDeleteNotes(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.softDeleteNotes(tenantId, ids, user.id);
    return { deleted: result.count };
  }

  // Files
  async listFolders(user: AuthenticatedUser, clientId: string) {
    await this.getClient(user, clientId);
    const tenantId = requireTenantId(user);
    return this.repo.ensureFolders(tenantId, clientId);
  }

  async listFiles(user: AuthenticatedUser, query: FileListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listFiles(tenantId, {
      ...q,
      clientId: query.clientId,
      folderId: query.folderId,
    });
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async createFile(user: AuthenticatedUser, dto: CreateFileDto) {
    const tenantId = requireTenantId(user);
    await this.getClient(user, dto.clientId);
    await this.repo.ensureFolders(tenantId, dto.clientId);
    const file = await this.repo.createFile(tenantId, {
      clientId: dto.clientId,
      folderId: dto.folderId,
      fileName: dto.fileName,
      mimeType: dto.mimeType,
      sizeBytes: BigInt(dto.sizeBytes ?? 0),
      objectKey: dto.objectKey,
      parentFileId: dto.parentFileId,
      userId: user.id,
    });
    await this.activities.log(tenantId, {
      clientId: dto.clientId,
      type: 'FILE_UPLOAD',
      title: `File uploaded: ${dto.fileName}`,
      metadata: { fileId: file.id, version: file.version },
      userId: user.id,
    });
    return file;
  }

  async bulkDeleteFiles(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.softDeleteFiles(tenantId, ids, user.id);
    return { deleted: result.count };
  }

  // Contracts
  async listContracts(user: AuthenticatedUser, query: ContractListQueryDto) {
    const tenantId = requireTenantId(user);
    const q = normalizeListQuery(query);
    const { items, total } = await this.repo.listContracts(tenantId, {
      ...q,
      clientId: query.clientId,
      status: query.status,
    });
    return buildPaginatedResult(items, total, q.page, q.limit);
  }

  async getContract(user: AuthenticatedUser, id: string) {
    const tenantId = requireTenantId(user);
    const item = await this.repo.findContract(tenantId, id);
    if (!item)
      throw new NotFoundException({ code: ErrorCodes.NOT_FOUND, message: 'Contract not found' });
    return item;
  }

  async createContract(user: AuthenticatedUser, dto: CreateContractDto) {
    const tenantId = requireTenantId(user);
    await this.getClient(user, dto.clientId);
    try {
      const contract = await this.repo.createContract(tenantId, {
        contractNumber: dto.contractNumber,
        title: dto.title,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        renewalDate: dto.renewalDate ? new Date(dto.renewalDate) : undefined,
        status: (dto.status as never) ?? 'DRAFT',
        signedFileKey: dto.signedFileKey,
        notes: dto.notes,
        tenant: { connect: { id: tenantId } },
        client: { connect: { id: dto.clientId } },
        createdBy: { connect: { id: user.id } },
        updatedBy: { connect: { id: user.id } },
      });
      if (contract.status === 'SIGNED') {
        await this.activities.log(tenantId, {
          clientId: dto.clientId,
          type: 'CONTRACT_SIGNED',
          title: `Contract signed: ${contract.contractNumber}`,
          metadata: { contractId: contract.id },
          userId: user.id,
        });
      }
      return contract;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: ErrorCodes.CONFLICT,
          message: 'Contract number already exists',
        });
      }
      throw error;
    }
  }

  async updateContract(user: AuthenticatedUser, id: string, dto: UpdateContractDto) {
    const existing = await this.getContract(user, id);
    const tenantId = requireTenantId(user);
    const contract = await this.repo.updateContract(tenantId, id, {
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.startDate !== undefined
        ? { startDate: dto.startDate ? new Date(dto.startDate) : null }
        : {}),
      ...(dto.endDate !== undefined ? { endDate: dto.endDate ? new Date(dto.endDate) : null } : {}),
      ...(dto.renewalDate !== undefined
        ? { renewalDate: dto.renewalDate ? new Date(dto.renewalDate) : null }
        : {}),
      ...(dto.status !== undefined ? { status: dto.status as never } : {}),
      ...(dto.signedFileKey !== undefined ? { signedFileKey: dto.signedFileKey } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      updatedBy: { connect: { id: user.id } },
    });
    if (dto.status === 'SIGNED' && existing.status !== 'SIGNED') {
      await this.activities.log(tenantId, {
        clientId: existing.clientId,
        type: 'CONTRACT_SIGNED',
        title: `Contract signed: ${contract.contractNumber}`,
        metadata: { contractId: contract.id },
        userId: user.id,
      });
    }
    return contract;
  }

  async bulkDeleteContracts(user: AuthenticatedUser, ids: string[]) {
    const tenantId = requireTenantId(user);
    const result = await this.repo.softDeleteContracts(tenantId, ids, user.id);
    return { deleted: result.count };
  }

  async dashboard(user: AuthenticatedUser) {
    const tenantId = requireTenantId(user);
    await this.repo.ensureDefaultStages(tenantId, user.id);
    return this.repo.dashboard(tenantId);
  }
}
