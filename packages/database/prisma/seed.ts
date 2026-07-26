import * as argon2 from 'argon2';
import {
  ALL_PERMISSIONS,
  SYSTEM_ROLE_PERMISSIONS,
  SystemRoles,
  RoleScope,
  audienceForSystemRole,
  type SystemRole,
} from '@hl/auth';
import { SERVICE_CATALOG } from '@hl/shared';
import { PrismaClient, TenantStatus, MembershipStatus, SubscriptionStatus } from '@prisma/client';
import { seedTenantBusinessDomain } from '../src/seed-tenant-business';
import { seedTenantCrm } from '../src/seed-tenant-crm';
import { seedTenantProjects } from '../src/seed-tenant-projects';
import { seedTenantCalendar } from '../src/seed-tenant-calendar';
import { seedTenantBriefs } from '../src/seed-tenant-briefs';
import { seedTenantApprovals } from '../src/seed-tenant-approvals';
import { seedTenantAnnotations } from '../src/seed-tenant-annotations';
import { seedTenantSocial } from '../src/seed-tenant-social';
import { seedTenantTickets } from '../src/seed-tenant-tickets';
import { seedTenantNotifications } from '../src/seed-tenant-notifications';
import { seedTenantPortal } from '../src/seed-tenant-portal';
import { seedTenantReports } from '../src/seed-tenant-reports';
import { seedTenantFiles } from '../src/seed-tenant-files';
import { seedTenantActivity } from '../src/seed-tenant-activity';
import { seedTenantBranding } from '../src/seed-tenant-branding';
import { seedTenantWebsites } from '../src/seed-tenant-websites';
import { seedTenantTeams } from '../src/seed-tenant-teams';

const prisma = new PrismaClient();

async function main() {
  console.warn('[seed] Starting HighLevel ERP foundation seed...');

  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SELECT set_config('app.is_platform_admin', 'true', true)`);
    await tx.$executeRawUnsafe(`SELECT set_config('app.current_tenant_id', '', true)`);

    for (const key of ALL_PERMISSIONS) {
      await tx.permission.upsert({
        where: { key },
        create: { key, description: key },
        update: {},
      });
    }

    for (const service of SERVICE_CATALOG) {
      await tx.service.upsert({
        where: { key: service.key },
        create: {
          key: service.key,
          name: service.name,
          description: service.description,
        },
        update: {
          name: service.name,
          description: service.description,
        },
      });
    }

    const starter = await tx.plan.upsert({
      where: { code: 'starter' },
      create: {
        code: 'starter',
        name: 'Starter',
        description: 'For small agencies getting started',
        maxUsers: 15,
        maxStorageGb: 50,
      },
      update: {},
    });

    await tx.plan.upsert({
      where: { code: 'growth' },
      create: {
        code: 'growth',
        name: 'Growth',
        description: 'For growing agencies',
        maxUsers: 50,
        maxStorageGb: 200,
      },
      update: {},
    });

    await tx.plan.upsert({
      where: { code: 'enterprise' },
      create: {
        code: 'enterprise',
        name: 'Enterprise',
        description: 'For large agencies with advanced needs',
        maxUsers: 500,
        maxStorageGb: 2000,
      },
      update: {},
    });

    const permissionRows = await tx.permission.findMany();
    const byKey = new Map(permissionRows.map((p) => [p.key, p.id]));

    for (const [roleKey, perms] of Object.entries(SYSTEM_ROLE_PERMISSIONS)) {
      const scope =
        roleKey === SystemRoles.PLATFORM_SUPER_ADMIN ? RoleScope.PLATFORM : RoleScope.TENANT;

      let role = await tx.role.findFirst({
        where: { key: roleKey, tenantId: null },
      });

      if (!role) {
        role = await tx.role.create({
          data: {
            key: roleKey,
            name: roleKey.replaceAll('_', ' '),
            description: `System role template: ${roleKey}`,
            scope,
            audience: audienceForSystemRole(roleKey as SystemRole),
            isSystem: true,
            tenantId: null,
          },
        });
      } else {
        await tx.role.update({
          where: { id: role.id },
          data: { audience: audienceForSystemRole(roleKey as SystemRole) },
        });
      }

      const allowedIds: string[] = [];
      for (const permKey of perms) {
        const permissionId = byKey.get(permKey);
        if (!permissionId) continue;
        allowedIds.push(permissionId);
        await tx.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: role.id,
              permissionId,
            },
          },
          create: { roleId: role.id, permissionId },
          update: {},
        });
      }
      if (allowedIds.length > 0) {
        await tx.rolePermission.deleteMany({
          where: {
            roleId: role.id,
            permissionId: { notIn: allowedIds },
          },
        });
      }
    }

    const platformEmail = (
      process.env.PLATFORM_ADMIN_EMAIL ?? 'platform@highlevel.local'
    ).toLowerCase();
    const platformPassword = process.env.PLATFORM_ADMIN_PASSWORD;
    if (process.env.NODE_ENV === 'production' && !platformPassword) {
      throw new Error('PLATFORM_ADMIN_PASSWORD is required when seeding production');
    }
    const resolvedPlatformPassword = platformPassword ?? 'PlatformAdmin!ChangeMe1';
    const passwordHash = await argon2.hash(resolvedPlatformPassword, {
      type: argon2.argon2id,
    });

    await tx.platformUser.upsert({
      where: { email: platformEmail },
      create: {
        email: platformEmail,
        firstName: 'Platform',
        lastName: 'Admin',
        passwordHash,
        isActive: true,
      },
      update: {
        passwordHash,
        isActive: true,
      },
    });

    const seedDemo =
      (process.env.SEED_DEMO_TENANT ??
        (process.env.NODE_ENV === 'production' ? 'false' : 'true')) === 'true';
    if (process.env.NODE_ENV === 'production' && seedDemo) {
      throw new Error('SEED_DEMO_TENANT must not be enabled in production');
    }
    if (!seedDemo) {
      console.warn(`[seed] Platform admin: ${platformEmail}`);
      return;
    }

    const slug = process.env.DEMO_TENANT_SLUG ?? 'acme';
    const name = process.env.DEMO_TENANT_NAME ?? 'High Level';
    const adminEmail = 'owner@highlevel.local';
    const simplePassword = 'password';

    const tenant = await tx.tenant.upsert({
      where: { slug },
      create: {
        slug,
        name,
        status: TenantStatus.ACTIVE,
        planId: starter.id,
        branding: { primaryColor: '#0F766E', logoUrl: null },
      },
      update: {
        name,
        status: TenantStatus.ACTIVE,
        planId: starter.id,
      },
    });

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setDate(periodEnd.getDate() + 30);

    const existingSub = await tx.subscription.findFirst({
      where: { tenantId: tenant.id },
    });
    if (!existingSub) {
      await tx.subscription.create({
        data: {
          tenantId: tenant.id,
          planId: starter.id,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
      });
    }

    const templates = await tx.role.findMany({
      where: { tenantId: null, scope: RoleScope.TENANT, isSystem: true },
      include: { rolePermissions: true },
    });

    for (const template of templates) {
      let tenantRole = await tx.role.findFirst({
        where: { tenantId: tenant.id, key: template.key },
      });
      if (!tenantRole) {
        tenantRole = await tx.role.create({
          data: {
            tenantId: tenant.id,
            key: template.key,
            name: template.name,
            description: template.description,
            scope: RoleScope.TENANT,
            audience: template.audience,
            isSystem: true,
          },
        });
        if (template.rolePermissions.length > 0) {
          await tx.rolePermission.createMany({
            data: template.rolePermissions.map((rp) => ({
              roleId: tenantRole!.id,
              permissionId: rp.permissionId,
            })),
            skipDuplicates: true,
          });
        }
      } else {
        await tx.role.update({
          where: { id: tenantRole.id },
          data: { audience: template.audience },
        });
      }
    }

    async function ensureTenantUser(input: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      roleKey: string;
    }) {
      const hash = await argon2.hash(input.password, { type: argon2.argon2id });
      let u = await tx.user.findUnique({
        where: { tenantId_email: { tenantId: tenant.id, email: input.email } },
      });
      if (!u) {
        u = await tx.user.create({
          data: {
            tenantId: tenant.id,
            email: input.email,
            firstName: input.firstName,
            lastName: input.lastName,
            isActive: true,
            credential: { create: { passwordHash: hash } },
            memberships: {
              create: {
                tenantId: tenant.id,
                status: MembershipStatus.ACTIVE,
                joinedAt: now,
              },
            },
          },
        });
      } else {
        await tx.userCredential.upsert({
          where: { userId: u.id },
          create: { userId: u.id, passwordHash: hash },
          update: { passwordHash: hash },
        });
        await tx.user.update({
          where: { id: u.id },
          data: { firstName: input.firstName, lastName: input.lastName, isActive: true },
        });
      }
      const role = await tx.role.findFirst({
        where: { tenantId: tenant.id, key: input.roleKey },
      });
      if (role) {
        await tx.userRole.upsert({
          where: { userId_roleId: { userId: u.id, roleId: role.id } },
          create: { userId: u.id, roleId: role.id, tenantId: tenant.id },
          update: {},
        });
      }
      return u;
    }

    const user = await ensureTenantUser({
      email: adminEmail,
      password: simplePassword,
      firstName: 'Company',
      lastName: 'Owner',
      roleKey: SystemRoles.TENANT_ADMIN,
    });

    const designer = await ensureTenantUser({
      email: 'staff@highlevel.local',
      password: simplePassword,
      firstName: 'Alex',
      lastName: 'Designer',
      roleKey: SystemRoles.GRAPHIC_DESIGNER,
    });

    const videoEditor = await ensureTenantUser({
      email: 'video@highlevel.local',
      password: simplePassword,
      firstName: 'Mia',
      lastName: 'Editor',
      roleKey: SystemRoles.VIDEO_EDITOR,
    });

    const photographer = await ensureTenantUser({
      email: 'photo@highlevel.local',
      password: simplePassword,
      firstName: 'Jordan',
      lastName: 'Lens',
      roleKey: SystemRoles.PHOTOGRAPHER,
    });

    const developer = await ensureTenantUser({
      email: 'dev@highlevel.local',
      password: simplePassword,
      firstName: 'Riley',
      lastName: 'Dev',
      roleKey: SystemRoles.WEB_DEVELOPER,
    });

    const contentLead = await ensureTenantUser({
      email: 'content@highlevel.local',
      password: simplePassword,
      firstName: 'Casey',
      lastName: 'Words',
      roleKey: SystemRoles.ACCOUNT_MANAGER,
    });

    const clientUser = await ensureTenantUser({
      email: 'client@highlevel.local',
      password: simplePassword,
      firstName: 'Sam',
      lastName: 'Client',
      roleKey: SystemRoles.CLIENT,
    });

    // Keep legacy demo emails working with the same simple password.
    await ensureTenantUser({
      email: 'admin@acme.local',
      password: simplePassword,
      firstName: 'Company',
      lastName: 'Owner',
      roleKey: SystemRoles.TENANT_ADMIN,
    });
    await ensureTenantUser({
      email: 'designer@acme.local',
      password: simplePassword,
      firstName: 'Alex',
      lastName: 'Designer',
      roleKey: SystemRoles.GRAPHIC_DESIGNER,
    });
    await ensureTenantUser({
      email: 'client@acme.local',
      password: simplePassword,
      firstName: 'Sam',
      lastName: 'Client',
      roleKey: SystemRoles.CLIENT,
    });

    // Sync missing tenant role permissions from system templates (do not prune admin edits).
    const tenantRoles = await tx.role.findMany({
      where: { tenantId: tenant.id, isSystem: true },
    });
    for (const tenantRole of tenantRoles) {
      const template = await tx.role.findFirst({
        where: { tenantId: null, key: tenantRole.key },
        include: { rolePermissions: true },
      });
      if (!template) continue;
      for (const rp of template.rolePermissions) {
        await tx.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: tenantRole.id,
              permissionId: rp.permissionId,
            },
          },
          create: {
            roleId: tenantRole.id,
            permissionId: rp.permissionId,
          },
          update: {},
        });
      }
    }

    await seedTenantBusinessDomain(tx, tenant.id);
    await seedTenantTeams(tx, tenant.id, [
      { id: user.id, email: adminEmail },
      { id: designer.id, email: 'staff@highlevel.local' },
      { id: videoEditor.id, email: 'video@highlevel.local' },
      { id: photographer.id, email: 'photo@highlevel.local' },
      { id: developer.id, email: 'dev@highlevel.local' },
      { id: contentLead.id, email: 'content@highlevel.local' },
    ]);
    await seedTenantCrm(tx, tenant.id, user.id);
    await seedTenantProjects(tx, tenant.id, user.id, designer.id);
    await seedTenantCalendar(tx, tenant.id, user.id, designer.id);
    await seedTenantBriefs(tx, tenant.id, user.id);
    await seedTenantApprovals(tx, tenant.id, user.id, designer.id);
    await seedTenantAnnotations(tx, tenant.id, user.id, designer.id);
    await seedTenantSocial(tx, tenant.id, user.id);
    await seedTenantTickets(tx, tenant.id, user.id, designer.id);
    await seedTenantNotifications(tx, tenant.id, user.id, [designer.id]);
    await seedTenantPortal(tx, tenant.id, user.id, clientUser.id);
    await seedTenantReports(tx, tenant.id, user.id);
    await seedTenantFiles(tx, tenant.id, user.id);
    await seedTenantActivity(tx, tenant.id, user.id);
    await seedTenantBranding(tx, tenant.id, user.id);
    await seedTenantWebsites(tx, tenant.id, user.id);

    console.warn(`[seed] Company ready: ${name}`);
    console.warn(`[seed] Owner: ${adminEmail} / ${simplePassword}`);
    console.warn(`[seed] Staff: staff@highlevel.local / ${simplePassword}`);
    console.warn(`[seed] Client: client@highlevel.local / ${simplePassword}`);
    console.warn(`[seed] Platform admin: ${platformEmail}`);
  });

  console.warn('[seed] Done.');
}

main()
  .catch((error) => {
    console.error('[seed] Failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
