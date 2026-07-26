import { SystemRoles, type AuthenticatedUser } from '@hl/auth';

export const APPROVAL_STAGES = [
  'DRAFT',
  'INTERNAL_REVIEW',
  'CREATIVE_DIRECTOR_REVIEW',
  'MANAGER_REVIEW',
  'CLIENT_REVIEW',
  'APPROVED',
  'PUBLISHED',
  'ARCHIVED',
] as const;

export type ApprovalStage = (typeof APPROVAL_STAGES)[number];

export const STAGE_LABEL: Record<ApprovalStage, string> = {
  DRAFT: 'Draft',
  INTERNAL_REVIEW: 'Internal Review',
  CREATIVE_DIRECTOR_REVIEW: 'Creative Director Review',
  MANAGER_REVIEW: 'Manager Review',
  CLIENT_REVIEW: 'Client Review',
  APPROVED: 'Approved',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
};

const NEXT: Partial<Record<ApprovalStage, ApprovalStage>> = {
  DRAFT: 'INTERNAL_REVIEW',
  INTERNAL_REVIEW: 'CREATIVE_DIRECTOR_REVIEW',
  CREATIVE_DIRECTOR_REVIEW: 'MANAGER_REVIEW',
  MANAGER_REVIEW: 'CLIENT_REVIEW',
  CLIENT_REVIEW: 'APPROVED',
  APPROVED: 'PUBLISHED',
  PUBLISHED: 'ARCHIVED',
};

export function nextStage(stage: ApprovalStage): ApprovalStage | null {
  return NEXT[stage] ?? null;
}

export function statusForStage(stage: ApprovalStage): string {
  switch (stage) {
    case 'DRAFT':
      return 'DRAFT';
    case 'INTERNAL_REVIEW':
    case 'CREATIVE_DIRECTOR_REVIEW':
    case 'MANAGER_REVIEW':
    case 'CLIENT_REVIEW':
      return 'IN_REVIEW';
    case 'APPROVED':
      return 'APPROVED';
    case 'PUBLISHED':
      return 'PUBLISHED';
    case 'ARCHIVED':
      return 'ARCHIVED';
    default:
      return 'DRAFT';
  }
}

export function socialStatusForStage(stage: ApprovalStage): string {
  switch (stage) {
    case 'DRAFT':
      return 'DRAFT';
    case 'INTERNAL_REVIEW':
    case 'CREATIVE_DIRECTOR_REVIEW':
    case 'MANAGER_REVIEW':
    case 'CLIENT_REVIEW':
      return 'IN_REVIEW';
    case 'APPROVED':
      return 'APPROVED';
    case 'PUBLISHED':
      return 'PUBLISHED';
    case 'ARCHIVED':
      return 'ARCHIVED';
    default:
      return 'DRAFT';
  }
}

/** Who can act on the current stage. */
export function canActOnStage(user: AuthenticatedUser, stage: ApprovalStage): boolean {
  const roles = new Set(user.roles ?? []);
  const perms = new Set(user.permissions ?? []);
  const isAdmin = roles.has(SystemRoles.TENANT_ADMIN) || roles.has(SystemRoles.MANAGER);
  const isCd = roles.has(SystemRoles.CREATIVE_DIRECTOR);
  const isAm = roles.has(SystemRoles.ACCOUNT_MANAGER);
  const isClient = roles.has(SystemRoles.CLIENT);

  // Clients only participate at client review (even if they also have approval:approve).
  if (isClient && !isAdmin && !isAm && !isCd) {
    return stage === 'CLIENT_REVIEW';
  }

  switch (stage) {
    case 'DRAFT':
      return (
        perms.has('deliverable:write') || perms.has('content:write') || perms.has('approval:write')
      );
    case 'INTERNAL_REVIEW':
      return isAdmin || isCd || isAm || perms.has('approval:approve');
    case 'CREATIVE_DIRECTOR_REVIEW':
      return isAdmin || isCd || perms.has('approval:approve');
    case 'MANAGER_REVIEW':
      return isAdmin || isAm || perms.has('approval:approve');
    case 'CLIENT_REVIEW':
      return (
        isClient ||
        isAdmin ||
        isAm ||
        perms.has('deliverable:approve') ||
        perms.has('content:approve')
      );
    case 'APPROVED':
      return isAdmin || isAm || perms.has('approval:approve') || perms.has('content:approve');
    case 'PUBLISHED':
      return isAdmin || perms.has('approval:approve');
    case 'ARCHIVED':
      return false;
    default:
      return false;
  }
}

export function inboxStagesForUser(user: AuthenticatedUser): ApprovalStage[] {
  return APPROVAL_STAGES.filter(
    (s) =>
      s !== 'DRAFT' &&
      s !== 'APPROVED' &&
      s !== 'PUBLISHED' &&
      s !== 'ARCHIVED' &&
      canActOnStage(user, s),
  );
}
