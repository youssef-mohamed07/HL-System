export type TenantStatus = 'ACTIVE' | 'SUSPENDED' | 'TRIAL' | 'CANCELLED';
export type SubscriptionStatus = 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'TRIALING';

export type PlatformPlan = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  maxUsers: number;
  maxStorageGb: number;
  isActive: boolean;
  _count?: { tenants: number; subscriptions: number };
};

export type PlatformTenant = {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  createdAt: string;
  plan?: PlatformPlan | null;
  subscriptions?: Array<{
    id: string;
    status: SubscriptionStatus;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    planId: string;
  }>;
  _count?: { users: number };
};

export type PlatformSubscription = {
  id: string;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  createdAt: string;
  tenant: { id: string; name: string; slug: string; status: TenantStatus };
  plan: PlatformPlan;
};

export type PlatformOperator = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
};

export type PlatformTenantUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  tenant: { id: string; name: string; slug: string };
  userRoles: Array<{ role: { key: string; name: string } }>;
};

export type PlatformOverview = {
  tenants: { total: number; byStatus: Record<string, number> };
  subscriptions: { total: number; byStatus: Record<string, number> };
  plans: { active: number; items: PlatformPlan[] };
  users: { platform: number; tenant: number; tenantActive: number };
  recentTenants: PlatformTenant[];
};

export const TENANT_STATUSES: TenantStatus[] = ['ACTIVE', 'TRIAL', 'SUSPENDED', 'CANCELLED'];

export function formatWhen(iso?: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}
