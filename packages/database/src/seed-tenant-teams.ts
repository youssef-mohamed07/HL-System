import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

type StaffRef = { id: string; email: string };

const TEAM_META: Record<string, string> = {
  design_team: 'Brand systems, campaigns, and daily creative production.',
  video_team: 'Motion, reels, and long-form edit for paid + organic.',
  development_team: 'Websites, landing pages, and product builds.',
  content_team: 'Copy, social calendar, and always-on storytelling.',
  moderation_team: 'Community replies, inbox, and brand safety.',
  photography_team: 'Product shoots, lifestyle, and event coverage.',
};

/** Which staff emails land on which teams (lead first). */
const TEAM_ROSTER: Record<
  string,
  Array<{ email: string; role: 'LEAD' | 'MEMBER' | 'CONTRIBUTOR' }>
> = {
  design_team: [
    { email: 'staff@highlevel.local', role: 'LEAD' },
    { email: 'owner@highlevel.local', role: 'CONTRIBUTOR' },
    { email: 'video@highlevel.local', role: 'MEMBER' },
  ],
  photography_team: [
    { email: 'photo@highlevel.local', role: 'LEAD' },
    { email: 'staff@highlevel.local', role: 'MEMBER' },
  ],
  video_team: [
    { email: 'video@highlevel.local', role: 'LEAD' },
    { email: 'staff@highlevel.local', role: 'MEMBER' },
    { email: 'content@highlevel.local', role: 'CONTRIBUTOR' },
  ],
  content_team: [
    { email: 'content@highlevel.local', role: 'LEAD' },
    { email: 'owner@highlevel.local', role: 'MEMBER' },
    { email: 'staff@highlevel.local', role: 'CONTRIBUTOR' },
  ],
  development_team: [
    { email: 'dev@highlevel.local', role: 'LEAD' },
    { email: 'owner@highlevel.local', role: 'MEMBER' },
  ],
  moderation_team: [
    { email: 'content@highlevel.local', role: 'LEAD' },
    { email: 'photo@highlevel.local', role: 'MEMBER' },
  ],
};

/**
 * Fills team descriptions + memberships for the demo tenant (idempotent).
 */
export async function seedTenantTeams(tx: Tx, tenantId: string, staff: StaffRef[]): Promise<void> {
  const byEmail = new Map(staff.map((s) => [s.email.toLowerCase(), s.id]));
  const teams = await tx.team.findMany({
    where: { tenantId, deletedAt: null },
  });

  for (const team of teams) {
    const description = TEAM_META[team.key];
    if (description && !team.description) {
      await tx.team.update({
        where: { id: team.id },
        data: { description },
      });
    } else if (description) {
      await tx.team.update({
        where: { id: team.id },
        data: { description },
      });
    }

    const roster = TEAM_ROSTER[team.key] ?? [];
    for (const seat of roster) {
      const userId = byEmail.get(seat.email.toLowerCase());
      if (!userId) continue;

      const existing = await tx.teamMember.findFirst({
        where: { tenantId, teamId: team.id, userId, deletedAt: null },
      });
      if (existing) {
        if (existing.role !== seat.role) {
          await tx.teamMember.update({
            where: { id: existing.id },
            data: { role: seat.role, status: 'ACTIVE' },
          });
        }
        continue;
      }

      await tx.teamMember.create({
        data: {
          tenantId,
          teamId: team.id,
          userId,
          businessUnitId: team.businessUnitId,
          role: seat.role,
          status: 'ACTIVE',
        },
      });
    }
  }
}
