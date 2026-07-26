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
  updatedAt?: string;
  plan?: PlatformPlan | null;
  subscriptions?: Array<{
    id: string;
    status: SubscriptionStatus;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    plan?: PlatformPlan;
  }>;
  _count?: {
    users: number;
    projects?: number;
    crmClients?: number;
    files?: number;
    supportTickets?: number;
  };
  users?: PlatformTenantUser[];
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
  tenant?: { id: string; name: string; slug: string };
  userRoles: Array<{ role: { key: string; name: string } }>;
};

export type AuditRow = {
  id: string;
  action: string;
  resource?: string | null;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
  tenant?: { id: string; name: string; slug: string } | null;
  actorPlatform?: {
    id?: string;
    email: string;
    firstName: string;
    lastName: string;
  } | null;
  actorUser?: {
    id?: string;
    email: string;
    firstName: string;
    lastName: string;
  } | null;
};

export type PlatformOverview = {
  tenants: { total: number; byStatus: Record<string, number> };
  subscriptions: { total: number; byStatus: Record<string, number> };
  plans: { active: number; items: PlatformPlan[] };
  users: { platform: number; tenant: number; tenantActive: number };
  recentTenants: PlatformTenant[];
  recentAudit?: AuditRow[];
};

export type HealthStatus = {
  status: 'ok' | 'degraded';
  checks: Record<string, 'up' | 'down'>;
};

export type Paginated<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export const TENANT_STATUSES: TenantStatus[] = ['ACTIVE', 'TRIAL', 'SUSPENDED', 'CANCELLED'];
export const SUB_STATUSES: SubscriptionStatus[] = ['ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELLED'];

export function formatWhen(iso?: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatDate(iso?: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}
