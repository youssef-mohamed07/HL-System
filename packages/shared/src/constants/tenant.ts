export const TenantStatus = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  TRIAL: 'TRIAL',
  CANCELLED: 'CANCELLED',
} as const;

export type TenantStatusValue = (typeof TenantStatus)[keyof typeof TenantStatus];

export const MembershipStatus = {
  ACTIVE: 'ACTIVE',
  INVITED: 'INVITED',
  DISABLED: 'DISABLED',
} as const;

export type MembershipStatusValue = (typeof MembershipStatus)[keyof typeof MembershipStatus];
