import {
  AGENCY_CLIENT_PERMISSIONS,
  AGENCY_OPS_PERMISSIONS,
  AGENCY_TALENT_PERMISSIONS,
  BUSINESS_DOMAIN_PERMISSIONS,
  BUSINESS_DOMAIN_READ_PERMISSIONS,
  Permissions,
  type Permission,
} from './permissions';

export const RoleScope = {
  PLATFORM: 'PLATFORM',
  TENANT: 'TENANT',
} as const;

export type RoleScopeValue = (typeof RoleScope)[keyof typeof RoleScope];

export const RoleAudience = {
  INTERNAL: 'INTERNAL',
  CLIENT: 'CLIENT',
} as const;

export type RoleAudienceValue = (typeof RoleAudience)[keyof typeof RoleAudience];

export const SystemRoles = {
  PLATFORM_SUPER_ADMIN: 'PLATFORM_SUPER_ADMIN',
  TENANT_ADMIN: 'TENANT_ADMIN',
  MANAGER: 'MANAGER',
  ACCOUNT_MANAGER: 'ACCOUNT_MANAGER',
  GRAPHIC_DESIGNER: 'GRAPHIC_DESIGNER',
  VIDEO_EDITOR: 'VIDEO_EDITOR',
  PHOTOGRAPHER: 'PHOTOGRAPHER',
  CREATIVE_DIRECTOR: 'CREATIVE_DIRECTOR',
  MODERATOR: 'MODERATOR',
  WEB_DEVELOPER: 'WEB_DEVELOPER',
  CLIENT: 'CLIENT',
} as const;

export type SystemRole = (typeof SystemRoles)[keyof typeof SystemRoles];

export function audienceForSystemRole(role: SystemRole): RoleAudienceValue {
  return role === SystemRoles.CLIENT ? RoleAudience.CLIENT : RoleAudience.INTERNAL;
}

const talentBase: Permission[] = [
  Permissions.FILE_READ,
  Permissions.FILE_WRITE,
  Permissions.PROJECT_READ,
  Permissions.TASK_READ,
  Permissions.TASK_WRITE,
  ...AGENCY_TALENT_PERMISSIONS,
];

/** Default permission matrix for system role templates (seeded into DB). */
export const SYSTEM_ROLE_PERMISSIONS: Record<SystemRole, readonly Permission[]> = {
  [SystemRoles.PLATFORM_SUPER_ADMIN]: [
    Permissions.PLATFORM_TENANT_READ,
    Permissions.PLATFORM_TENANT_WRITE,
    Permissions.PLATFORM_PLAN_READ,
    Permissions.PLATFORM_PLAN_WRITE,
    Permissions.PLATFORM_ANALYTICS_READ,
    Permissions.PLATFORM_AUDIT_READ,
  ],
  [SystemRoles.TENANT_ADMIN]: [
    Permissions.TENANT_SETTINGS_READ,
    Permissions.TENANT_SETTINGS_WRITE,
    Permissions.TENANT_BRANDING_WRITE,
    Permissions.USER_READ,
    Permissions.USER_WRITE,
    Permissions.USER_INVITE,
    Permissions.USER_DISABLE,
    Permissions.ROLE_READ,
    Permissions.ROLE_WRITE,
    Permissions.PERMISSION_ASSIGN,
    Permissions.FILE_READ,
    Permissions.FILE_WRITE,
    Permissions.FILE_DELETE,
    ...BUSINESS_DOMAIN_PERMISSIONS,
    Permissions.CRM_READ,
    Permissions.CRM_WRITE,
    Permissions.PROJECT_READ,
    Permissions.PROJECT_WRITE,
    Permissions.TASK_READ,
    Permissions.TASK_WRITE,
    Permissions.FINANCE_READ,
    Permissions.FINANCE_WRITE,
    ...AGENCY_OPS_PERMISSIONS,
    Permissions.INTEGRATION_WRITE,
  ],
  [SystemRoles.MANAGER]: [
    Permissions.TENANT_SETTINGS_READ,
    Permissions.USER_READ,
    Permissions.USER_INVITE,
    Permissions.ROLE_READ,
    Permissions.FILE_READ,
    Permissions.FILE_WRITE,
    ...BUSINESS_DOMAIN_PERMISSIONS,
    Permissions.CRM_READ,
    Permissions.CRM_WRITE,
    Permissions.PROJECT_READ,
    Permissions.PROJECT_WRITE,
    Permissions.TASK_READ,
    Permissions.TASK_WRITE,
    Permissions.FINANCE_READ,
    ...AGENCY_OPS_PERMISSIONS,
  ],
  [SystemRoles.ACCOUNT_MANAGER]: [
    ...talentBase,
    ...BUSINESS_DOMAIN_READ_PERMISSIONS,
    Permissions.USER_READ,
    Permissions.CLIENT_WORKSPACE_WRITE,
    Permissions.TAG_WRITE,
    Permissions.LABEL_WRITE,
    Permissions.CRM_READ,
    Permissions.CRM_WRITE,
    Permissions.PROJECT_READ,
    Permissions.PROJECT_WRITE,
    Permissions.BRIEF_WRITE,
    Permissions.BRIEF_APPROVE,
    Permissions.CONTENT_APPROVE,
    Permissions.CONTENT_EXPORT,
    Permissions.TICKET_ASSIGN,
    Permissions.DELIVERABLE_APPROVE,
    Permissions.APPROVAL_APPROVE,
    Permissions.APPROVAL_WRITE,
    Permissions.INVOICE_READ,
    Permissions.INVOICE_WRITE,
    Permissions.FINANCE_READ,
    Permissions.REPORT_READ,
    Permissions.REPORT_WRITE,
    Permissions.REPORT_EXPORT,
    Permissions.CALENDAR_WRITE,
    Permissions.LEAVE_APPROVE,
  ],
  [SystemRoles.GRAPHIC_DESIGNER]: talentBase,
  [SystemRoles.VIDEO_EDITOR]: talentBase,
  [SystemRoles.PHOTOGRAPHER]: talentBase,
  [SystemRoles.CREATIVE_DIRECTOR]: [
    ...talentBase,
    ...BUSINESS_DOMAIN_READ_PERMISSIONS,
    Permissions.TEAM_WRITE,
    Permissions.PROJECT_WRITE,
    Permissions.CRM_READ,
    Permissions.USER_READ,
    Permissions.BRIEF_WRITE,
    Permissions.BRIEF_APPROVE,
    Permissions.DELIVERABLE_APPROVE,
    Permissions.CONTENT_APPROVE,
    Permissions.CONTENT_EXPORT,
    Permissions.APPROVAL_APPROVE,
    Permissions.APPROVAL_WRITE,
    Permissions.TASK_ASSIGN,
    Permissions.REPORT_READ,
    Permissions.LEAVE_APPROVE,
  ],
  [SystemRoles.MODERATOR]: [
    Permissions.USER_READ,
    Permissions.FILE_READ,
    Permissions.PROJECT_READ,
    Permissions.TASK_READ,
    Permissions.CRM_READ,
    ...BUSINESS_DOMAIN_READ_PERMISSIONS,
    Permissions.CONTENT_READ,
    Permissions.CONTENT_WRITE,
    Permissions.CONTENT_COMMENT,
    Permissions.COMMENT_READ,
    Permissions.COMMENT_WRITE,
    Permissions.NOTIFICATION_READ,
    Permissions.CALENDAR_READ,
    Permissions.TICKET_READ,
    Permissions.TICKET_WRITE,
    Permissions.MESSAGE_READ,
    Permissions.MESSAGE_WRITE,
    Permissions.APPROVAL_READ,
  ],
  [SystemRoles.WEB_DEVELOPER]: talentBase,
  /** External client — own projects/delivery only. */
  [SystemRoles.CLIENT]: [
    Permissions.FILE_READ,
    Permissions.PROJECT_READ,
    Permissions.TASK_READ,
    ...AGENCY_CLIENT_PERMISSIONS,
  ],
};
