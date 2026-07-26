import { SystemRoles, type SystemRole } from '@hl/auth';
import type { AuthUser } from '@/stores/auth-store';

/** Primary product experience — one per session, drives nav shell + dashboard. */
export type ExperienceRole =
  | 'PLATFORM_ADMIN'
  | 'TENANT_ADMIN'
  | 'MANAGER'
  | 'ACCOUNT_MANAGER'
  | 'GRAPHIC_DESIGNER'
  | 'VIDEO_EDITOR'
  | 'MODERATOR'
  | 'PHOTOGRAPHER'
  | 'WEB_DEVELOPER'
  | 'CREATIVE_DIRECTOR'
  | 'CLIENT';

const ROLE_PRIORITY: ExperienceRole[] = [
  'PLATFORM_ADMIN',
  'TENANT_ADMIN',
  'MANAGER',
  'ACCOUNT_MANAGER',
  'CREATIVE_DIRECTOR',
  'GRAPHIC_DESIGNER',
  'VIDEO_EDITOR',
  'PHOTOGRAPHER',
  'WEB_DEVELOPER',
  'MODERATOR',
  'CLIENT',
];

const SYSTEM_TO_EXPERIENCE: Partial<Record<SystemRole, ExperienceRole>> = {
  [SystemRoles.PLATFORM_SUPER_ADMIN]: 'PLATFORM_ADMIN',
  [SystemRoles.TENANT_ADMIN]: 'TENANT_ADMIN',
  [SystemRoles.MANAGER]: 'MANAGER',
  [SystemRoles.ACCOUNT_MANAGER]: 'ACCOUNT_MANAGER',
  [SystemRoles.GRAPHIC_DESIGNER]: 'GRAPHIC_DESIGNER',
  [SystemRoles.VIDEO_EDITOR]: 'VIDEO_EDITOR',
  [SystemRoles.PHOTOGRAPHER]: 'PHOTOGRAPHER',
  [SystemRoles.CREATIVE_DIRECTOR]: 'CREATIVE_DIRECTOR',
  [SystemRoles.MODERATOR]: 'MODERATOR',
  [SystemRoles.WEB_DEVELOPER]: 'WEB_DEVELOPER',
  [SystemRoles.CLIENT]: 'CLIENT',
};

export const EXPERIENCE_LABELS: Record<ExperienceRole, string> = {
  PLATFORM_ADMIN: 'Platform Admin',
  TENANT_ADMIN: 'Company Owner',
  MANAGER: 'Manager',
  ACCOUNT_MANAGER: 'Account Manager',
  GRAPHIC_DESIGNER: 'Graphic Designer',
  VIDEO_EDITOR: 'Video Editor',
  MODERATOR: 'Moderator',
  PHOTOGRAPHER: 'Photographer',
  WEB_DEVELOPER: 'Web Developer',
  CREATIVE_DIRECTOR: 'Creative Director',
  CLIENT: 'Client',
};

/** Roles that run the company (full control or near-full). */
export function isCompanyOwnerRole(role: ExperienceRole): boolean {
  return role === 'TENANT_ADMIN' || role === 'MANAGER' || role === 'PLATFORM_ADMIN';
}

/** Internal staff who deliver work (not clients). */
export function isStaffRole(role: ExperienceRole): boolean {
  return (
    role === 'GRAPHIC_DESIGNER' ||
    role === 'VIDEO_EDITOR' ||
    role === 'PHOTOGRAPHER' ||
    role === 'WEB_DEVELOPER'
  );
}

export function isClientRole(role: ExperienceRole): boolean {
  return role === 'CLIENT';
}

function inferFromPermissions(user: AuthUser): ExperienceRole {
  const p = new Set(user.permissions);
  if (user.roleScope === 'PLATFORM') return 'PLATFORM_ADMIN';
  if (user.audience === 'CLIENT') return 'CLIENT';
  if (p.has('role:write') || p.has('tenant:settings:write')) return 'TENANT_ADMIN';
  if (p.has('finance:read') && p.has('user:invite')) return 'MANAGER';
  if (p.has('crm:write') && p.has('project:write')) return 'ACCOUNT_MANAGER';
  if (p.has('project:write') || p.has('crm:read')) return 'ACCOUNT_MANAGER';
  if (p.has('task:write') || p.has('deliverable:write') || p.has('content:write')) {
    return 'GRAPHIC_DESIGNER';
  }
  // Fail closed: unknown custom internal role gets staff shell, never owner.
  if (user.audience === 'INTERNAL') return 'GRAPHIC_DESIGNER';
  return 'CLIENT';
}

export function resolveExperienceRole(user: AuthUser | null): ExperienceRole {
  if (!user) return 'CLIENT';
  if (user.roleScope === 'PLATFORM') return 'PLATFORM_ADMIN';
  if (user.audience === 'CLIENT') return 'CLIENT';

  const mapped = (user.roles ?? [])
    .map((key) => SYSTEM_TO_EXPERIENCE[key as SystemRole])
    .filter((r): r is ExperienceRole => Boolean(r));

  if (mapped.length === 0) return inferFromPermissions(user);

  const picked = ROLE_PRIORITY.find((role) => mapped.includes(role)) ?? mapped[0];
  return picked ?? inferFromPermissions(user);
}

export function canAccessSettings(user: AuthUser | null): boolean {
  if (!user || user.audience === 'CLIENT') return false;
  const p = user.permissions ?? [];
  return (
    p.includes('tenant:settings:read') || p.includes('role:read') || p.includes('permission:assign')
  );
}
