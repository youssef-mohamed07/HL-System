import type { Prisma } from '@prisma/client';
import { DEFAULT_PIPELINE_STAGES } from '@hl/shared';

type Tx = Prisma.TransactionClient;

type DemoClient = {
  name: string;
  companyName: string;
  email: string;
  phone: string;
  industry: string;
  country: string;
  city: string;
  status: 'ACTIVE' | 'QUALIFIED' | 'LEAD' | 'PROPOSAL_SENT' | 'NEGOTIATION' | 'ON_HOLD';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  source: string;
  stageKey: string;
  dealTitle: string;
  amount: number;
  contact: { firstName: string; lastName: string; jobTitle: string };
};

const DEMO_CLIENTS: DemoClient[] = [
  {
    name: 'Northwind Retail',
    companyName: 'Northwind LLC',
    email: 'hello@northwind.example',
    phone: '+1-555-0101',
    industry: 'Retail',
    country: 'United States',
    city: 'Seattle',
    status: 'ACTIVE',
    priority: 'HIGH',
    source: 'Referral',
    stageKey: 'won',
    dealTitle: 'Annual brand retainer',
    amount: 48000,
    contact: { firstName: 'Alex', lastName: 'Morgan', jobTitle: 'Marketing Director' },
  },
  {
    name: 'Bright Studio',
    companyName: 'Bright Creative Co',
    email: 'team@brightstudio.example',
    phone: '+1-555-0102',
    industry: 'Agency',
    country: 'United Arab Emirates',
    city: 'Dubai',
    status: 'QUALIFIED',
    priority: 'MEDIUM',
    source: 'Inbound',
    stageKey: 'qualified',
    dealTitle: 'Social content package',
    amount: 18000,
    contact: { firstName: 'Sara', lastName: 'Hassan', jobTitle: 'Head of Growth' },
  },
  {
    name: 'Harbor Logistics',
    companyName: 'Harbor Group',
    email: 'ops@harbor.example',
    phone: '+1-555-0103',
    industry: 'Logistics',
    country: 'Saudi Arabia',
    city: 'Riyadh',
    status: 'LEAD',
    priority: 'URGENT',
    source: 'Cold outreach',
    stageKey: 'new_lead',
    dealTitle: 'Website redesign discovery',
    amount: 12000,
    contact: { firstName: 'Omar', lastName: 'Fahad', jobTitle: 'COO' },
  },
  {
    name: 'Lumen Health',
    companyName: 'Lumen Clinics',
    email: 'brand@lumen.example',
    phone: '+1-555-0104',
    industry: 'Healthcare',
    country: 'Egypt',
    city: 'Cairo',
    status: 'PROPOSAL_SENT',
    priority: 'HIGH',
    source: 'Conference',
    stageKey: 'proposal',
    dealTitle: 'Patient app UI kit',
    amount: 32000,
    contact: { firstName: 'Nour', lastName: 'Adel', jobTitle: 'Product Lead' },
  },
  {
    name: 'Atlas Finance',
    companyName: 'Atlas Capital',
    email: 'comms@atlas.example',
    phone: '+1-555-0105',
    industry: 'Finance',
    country: 'United Kingdom',
    city: 'London',
    status: 'NEGOTIATION',
    priority: 'HIGH',
    source: 'Partner',
    stageKey: 'negotiation',
    dealTitle: 'Q4 campaign production',
    amount: 56000,
    contact: { firstName: 'James', lastName: 'Cole', jobTitle: 'CMO' },
  },
  {
    name: 'Cedar Hotels',
    companyName: 'Cedar Hospitality',
    email: 'marketing@cedar.example',
    phone: '+1-555-0106',
    industry: 'Hospitality',
    country: 'Lebanon',
    city: 'Beirut',
    status: 'ACTIVE',
    priority: 'MEDIUM',
    source: 'Referral',
    stageKey: 'discovery',
    dealTitle: 'Property photography retainer',
    amount: 22000,
    contact: { firstName: 'Maya', lastName: 'Khoury', jobTitle: 'Brand Manager' },
  },
  {
    name: 'Orbit Education',
    companyName: 'Orbit Learning',
    email: 'hello@orbit.example',
    phone: '+1-555-0107',
    industry: 'Education',
    country: 'Jordan',
    city: 'Amman',
    status: 'ON_HOLD',
    priority: 'LOW',
    source: 'Inbound',
    stageKey: 'lost',
    dealTitle: 'LMS brand system',
    amount: 15000,
    contact: { firstName: 'Rami', lastName: 'Saleh', jobTitle: 'Founder' },
  },
  {
    name: 'Pulse Fitness',
    companyName: 'Pulse Group',
    email: 'studio@pulse.example',
    phone: '+1-555-0108',
    industry: 'Fitness',
    country: 'United Arab Emirates',
    city: 'Abu Dhabi',
    status: 'QUALIFIED',
    priority: 'MEDIUM',
    source: 'Instagram',
    stageKey: 'discovery',
    dealTitle: 'Membership launch film',
    amount: 27500,
    contact: { firstName: 'Layla', lastName: 'Nasser', jobTitle: 'Marketing Manager' },
  },
];

/**
 * Seeds CRM pipeline stages and a dense demo dataset for a tenant (idempotent).
 */
export async function seedTenantCrm(
  tx: Tx,
  tenantId: string,
  accountManagerId?: string,
): Promise<void> {
  for (const stage of DEFAULT_PIPELINE_STAGES) {
    const existing = await tx.crmPipelineStage.findFirst({
      where: { tenantId, key: stage.key },
    });
    if (!existing) {
      await tx.crmPipelineStage.create({
        data: {
          tenantId,
          key: stage.key,
          name: stage.name,
          probability: stage.probability,
          sortOrder: stage.sortOrder,
          color: stage.color,
          isWon: stage.isWon,
          isLost: stage.isLost,
        },
      });
    }
  }

  const stages = await tx.crmPipelineStage.findMany({ where: { tenantId, deletedAt: null } });
  const stageByKey = new Map(stages.map((s) => [s.key, s]));
  const now = Date.now();

  for (const [index, demo] of DEMO_CLIENTS.entries()) {
    let company = await tx.crmCompany.findFirst({
      where: { tenantId, name: demo.companyName, deletedAt: null },
    });
    if (!company) {
      company = await tx.crmCompany.create({
        data: {
          tenantId,
          name: demo.companyName,
          industry: demo.industry,
          email: demo.email,
          phone: demo.phone,
          country: demo.country,
          city: demo.city,
          website: `https://${demo.email.split('@')[1]}`,
          createdById: accountManagerId,
          updatedById: accountManagerId,
        },
      });
    }

    let client = await tx.crmClient.findFirst({
      where: { tenantId, email: demo.email, deletedAt: null },
    });
    if (!client) {
      client = await tx.crmClient.create({
        data: {
          tenantId,
          name: demo.name,
          companyName: demo.companyName,
          companyId: company.id,
          email: demo.email,
          phone: demo.phone,
          industry: demo.industry,
          country: demo.country,
          city: demo.city,
          status: demo.status,
          priority: demo.priority,
          source: demo.source,
          accountManagerId,
          createdById: accountManagerId,
          updatedById: accountManagerId,
        },
      });

      await tx.crmClientFolder.createMany({
        data: [
          { tenantId, clientId: client.id, key: 'CONTRACTS', name: 'Contracts' },
          { tenantId, clientId: client.id, key: 'BRAND_ASSETS', name: 'Brand Assets' },
          { tenantId, clientId: client.id, key: 'IDENTITY', name: 'Identity' },
          { tenantId, clientId: client.id, key: 'BRIEFS', name: 'Briefs' },
          { tenantId, clientId: client.id, key: 'INVOICES', name: 'Invoices' },
          { tenantId, clientId: client.id, key: 'OTHER', name: 'Other' },
        ],
      });

      await tx.crmContact.create({
        data: {
          tenantId,
          clientId: client.id,
          firstName: demo.contact.firstName,
          lastName: demo.contact.lastName,
          jobTitle: demo.contact.jobTitle,
          email: demo.email,
          isPrimary: true,
          createdById: accountManagerId,
          updatedById: accountManagerId,
        },
      });
    } else if (!client.companyId) {
      await tx.crmClient.update({
        where: { id: client.id },
        data: { companyId: company.id, updatedById: accountManagerId },
      });
    }

    const existingDeal = await tx.crmDeal.findFirst({
      where: { tenantId, clientId: client.id, title: demo.dealTitle, deletedAt: null },
    });
    if (!existingDeal) {
      const stage = stageByKey.get(demo.stageKey) ?? stages[0];
      if (stage) {
        await tx.crmDeal.create({
          data: {
            tenantId,
            clientId: client.id,
            stageId: stage.id,
            title: demo.dealTitle,
            amount: demo.amount,
            currency: 'USD',
            probability: stage.probability,
            expectedCloseDate: new Date(now + 1000 * 60 * 60 * 24 * (14 + index * 7)),
            ownerId: accountManagerId,
            notes: `Seeded opportunity for ${demo.name}`,
            createdById: accountManagerId,
            updatedById: accountManagerId,
          },
        });
      }
    }

    const activityTitle = `Discovery call notes — ${demo.name}`;
    const existingActivity = await tx.crmActivity.findFirst({
      where: { tenantId, clientId: client.id, title: activityTitle, deletedAt: null },
    });
    if (!existingActivity) {
      await tx.crmActivity.create({
        data: {
          tenantId,
          clientId: client.id,
          type: index % 2 === 0 ? 'MEETING' : 'EMAIL',
          title: activityTitle,
          body: `Discussed scope, timeline, and budget with ${demo.contact.firstName}. Next step: send proposal.`,
          occurredAt: new Date(now - 1000 * 60 * 60 * 24 * (index + 1)),
          createdById: accountManagerId,
          updatedById: accountManagerId,
        },
      });
    }

    const noteTitle = `Account snapshot — ${demo.name}`;
    const existingNote = await tx.crmNote.findFirst({
      where: { tenantId, clientId: client.id, title: noteTitle, deletedAt: null },
    });
    if (!existingNote) {
      await tx.crmNote.create({
        data: {
          tenantId,
          clientId: client.id,
          title: noteTitle,
          body: `${demo.name} is a ${demo.priority.toLowerCase()} priority ${demo.industry.toLowerCase()} account from ${demo.source}. Primary contact: ${demo.contact.firstName} ${demo.contact.lastName}.`,
          isPinned: index < 2,
          createdById: accountManagerId,
          updatedById: accountManagerId,
        },
      });
    }

    const meetingTitle = `Weekly sync — ${demo.name}`;
    const project = await tx.project.findFirst({
      where: { tenantId, clientId: client.id, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    const staffUsers = await tx.user.findMany({
      where: { tenantId, isActive: true },
      select: { id: true },
      take: 4,
    });
    const attendeeIds = Array.from(
      new Set(
        [accountManagerId, ...staffUsers.map((u) => u.id)].filter((id): id is string =>
          Boolean(id),
        ),
      ),
    ).slice(0, 3);

    const providers = ['ZOOM', 'GOOGLE_MEET', 'TEAMS'] as const;
    const provider = providers[index % providers.length]!;
    const conferenceUrl =
      provider === 'ZOOM'
        ? `https://zoom.us/j/55${1000000 + index}`
        : provider === 'GOOGLE_MEET'
          ? `https://meet.google.com/abc-defg-h${index}`
          : `https://teams.microsoft.com/l/meetup-join/19%3ameeting_demo${index}%40thread.v2/0`;

    let meeting = await tx.crmMeeting.findFirst({
      where: { tenantId, clientId: client.id, title: meetingTitle, deletedAt: null },
    });
    if (!meeting) {
      const startsAt = new Date(now + 1000 * 60 * 60 * (6 + index * 18));
      meeting = await tx.crmMeeting.create({
        data: {
          tenantId,
          clientId: client.id,
          projectId: project?.id,
          title: meetingTitle,
          startsAt,
          durationMin: index % 2 === 0 ? 30 : 45,
          notes: 'Agenda: status update, blockers, next deliverables, and client asks.',
          followUpAt: new Date(startsAt.getTime() + 1000 * 60 * 60 * 24 * 2),
          outcome: 'SCHEDULED',
          conferenceProvider: provider,
          conferenceUrl,
          createdById: accountManagerId,
          updatedById: accountManagerId,
        },
      });
    } else {
      meeting = await tx.crmMeeting.update({
        where: { id: meeting.id },
        data: {
          projectId: meeting.projectId ?? project?.id,
          notes:
            meeting.notes ?? 'Agenda: status update, blockers, next deliverables, and client asks.',
          conferenceProvider: meeting.conferenceProvider ?? provider,
          conferenceUrl: meeting.conferenceUrl ?? conferenceUrl,
        },
      });
    }

    for (const userId of attendeeIds) {
      const existingAttendee = await tx.crmMeetingAttendee.findFirst({
        where: { meetingId: meeting.id, userId },
      });
      if (!existingAttendee) {
        await tx.crmMeetingAttendee.create({
          data: { tenantId, meetingId: meeting.id, userId },
        });
      }
    }

    const primaryContact = await tx.crmContact.findFirst({
      where: { tenantId, clientId: client.id, deletedAt: null },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
    if (primaryContact) {
      const existingContactInvite = await tx.crmMeetingAttendee.findFirst({
        where: { meetingId: meeting.id, contactId: primaryContact.id },
      });
      if (!existingContactInvite) {
        await tx.crmMeetingAttendee.create({
          data: { tenantId, meetingId: meeting.id, contactId: primaryContact.id },
        });
      }
    }

    // Calendar entries for each internal invitee + client-facing copy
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
    for (const userId of attendeeIds) {
      await tx.calendarEvent.create({
        data: {
          tenantId,
          ownerId: userId,
          clientId: client.id,
          projectId: meeting.projectId,
          type: 'MEETING',
          title: meeting.title,
          description,
          startsAt: meeting.startsAt,
          endsAt,
          sourceType: 'CRM_MEETING',
          sourceId: meeting.id,
          metadata: {
            conferenceUrl: meeting.conferenceUrl,
            conferenceProvider: meeting.conferenceProvider,
          },
        },
      });
    }
    await tx.calendarEvent.create({
      data: {
        tenantId,
        ownerId: null,
        clientId: client.id,
        projectId: meeting.projectId,
        type: 'MEETING',
        title: meeting.title,
        description,
        startsAt: meeting.startsAt,
        endsAt,
        sourceType: 'CRM_MEETING',
        sourceId: meeting.id,
        metadata: {
          conferenceUrl: meeting.conferenceUrl,
          conferenceProvider: meeting.conferenceProvider,
          clientFacing: true,
        },
      },
    });
  }
}
