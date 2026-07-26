import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Users,
  Video,
  Settings,
  Building2,
  Briefcase,
  UsersRound,
  UserCog,
  Handshake,
  Building,
  BarChart3,
  CreditCard,
  FolderKanban,
  CheckSquare,
  Package,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  LifeBuoy,
  FileText,
  Files,
  Search,
  Activity,
  Palette,
  Globe2,
  Inbox,
  ScrollText,
} from 'lucide-react';
import { hasAnyPermission } from '@hl/auth';
import type { AuthUser } from '@/stores/auth-store';
import {
  isClientRole,
  isCompanyOwnerRole,
  isStaffRole,
  resolveExperienceRole,
  type ExperienceRole,
} from './agency-experience';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** If set, path is allowed for route guard matching (prefix). */
  match?: string;
  /** Any of these permissions unlocks the item. Empty = always for that audience shell. */
  anyOf?: string[];
  /** Restrict to client or internal audience when set. */
  audience?: 'INTERNAL' | 'CLIENT';
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const COMPANY_ITEMS: NavItem[] = [
  { href: '/app', label: 'Dashboard', icon: LayoutDashboard, match: '/app' },
  {
    href: '/app/clients',
    label: 'Clients',
    icon: Users,
    match: '/app/clients',
    anyOf: ['crm:read'],
  },
  {
    href: '/app/crm/deals',
    label: 'Pipeline',
    icon: Handshake,
    match: '/app/crm',
    anyOf: ['crm:read'],
  },
  {
    href: '/app/finance',
    label: 'Finance',
    icon: CreditCard,
    match: '/app/finance',
    anyOf: ['finance:read', 'invoice:read'],
  },
  {
    href: '/app/meetings',
    label: 'Meetings',
    icon: Video,
    match: '/app/meetings',
    anyOf: ['calendar:read', 'meeting:read'],
  },
  {
    href: '/app/crm/companies',
    label: 'Companies',
    icon: Building,
    match: '/app/crm/companies',
    anyOf: ['crm:read'],
  },
];

const DELIVERY_ITEMS: NavItem[] = [
  {
    href: '/app/projects',
    label: 'Projects',
    icon: FolderKanban,
    match: '/app/projects',
    anyOf: ['project:read'],
  },
  {
    href: '/app/tasks',
    label: 'Tasks',
    icon: CheckSquare,
    match: '/app/tasks',
    anyOf: ['task:read'],
  },
  {
    href: '/app/deliverables',
    label: 'Deliverables',
    icon: Package,
    match: '/app/deliverables',
    anyOf: ['deliverable:read'],
  },
  {
    href: '/app/briefs',
    label: 'Briefs',
    icon: ScrollText,
    match: '/app/briefs',
    anyOf: ['brief:read'],
  },
  {
    href: '/app/calendar',
    label: 'Calendar',
    icon: CalendarDays,
    match: '/app/calendar',
    anyOf: ['calendar:read'],
  },
  {
    href: '/app/content-calendar',
    label: 'Social Studio',
    icon: CalendarRange,
    match: '/app/content-calendar',
    anyOf: ['content:read'],
  },
  {
    href: '/app/branding',
    label: 'Branding Studio',
    icon: Palette,
    match: '/app/branding',
    anyOf: ['file:read'],
  },
  {
    href: '/app/websites',
    label: 'Website Studio',
    icon: Globe2,
    match: '/app/websites',
    anyOf: ['file:read'],
  },
  {
    href: '/app/approvals',
    label: 'Approvals',
    icon: ClipboardCheck,
    match: '/app/approvals',
    anyOf: ['approval:read', 'approval:approve'],
  },
  {
    href: '/app/support',
    label: 'Help Desk',
    icon: LifeBuoy,
    match: '/app/support',
    anyOf: ['ticket:read'],
  },
  {
    href: '/app/reports',
    label: 'Reports',
    icon: FileText,
    match: '/app/reports',
    anyOf: ['report:read'],
  },
  { href: '/app/files', label: 'Files', icon: Files, match: '/app/files', anyOf: ['file:read'] },
  {
    href: '/app/search',
    label: 'Search',
    icon: Search,
    match: '/app/search',
    anyOf: ['project:read', 'file:read', 'crm:read'],
  },
  {
    href: '/app/activity',
    label: 'Activity',
    icon: Activity,
    match: '/app/activity',
    anyOf: ['project:read', 'file:read', 'crm:read'],
  },
  {
    href: '/app/notifications',
    label: 'Notifications',
    icon: Inbox,
    match: '/app/notifications',
    anyOf: ['notification:read'],
  },
  { href: '/app/inbox', label: 'Inbox', icon: Inbox, match: '/app/inbox', anyOf: ['message:read'] },
  {
    href: '/app/teams',
    label: 'Teams',
    icon: UsersRound,
    match: '/app/teams',
    anyOf: ['team:read'],
  },
];

const STAFF_DELIVERY: NavItem[] = [
  { href: '/app', label: 'Dashboard', icon: LayoutDashboard, match: '/app' },
  {
    href: '/app/projects',
    label: 'Projects',
    icon: FolderKanban,
    match: '/app/projects',
    anyOf: ['project:read'],
  },
  {
    href: '/app/tasks',
    label: 'My tasks',
    icon: CheckSquare,
    match: '/app/tasks',
    anyOf: ['task:read'],
  },
  {
    href: '/app/deliverables',
    label: 'Deliverables',
    icon: Package,
    match: '/app/deliverables',
    anyOf: ['deliverable:read'],
  },
  {
    href: '/app/briefs',
    label: 'Briefs',
    icon: ScrollText,
    match: '/app/briefs',
    anyOf: ['brief:read'],
  },
  {
    href: '/app/calendar',
    label: 'Calendar',
    icon: CalendarDays,
    match: '/app/calendar',
    anyOf: ['calendar:read'],
  },
  {
    href: '/app/content-calendar',
    label: 'Social Studio',
    icon: CalendarRange,
    match: '/app/content-calendar',
    anyOf: ['content:read'],
  },
  {
    href: '/app/branding',
    label: 'Branding Studio',
    icon: Palette,
    match: '/app/branding',
    anyOf: ['file:read'],
  },
  {
    href: '/app/websites',
    label: 'Website Studio',
    icon: Globe2,
    match: '/app/websites',
    anyOf: ['file:read'],
  },
  { href: '/app/files', label: 'Files', icon: Files, match: '/app/files', anyOf: ['file:read'] },
  {
    href: '/app/search',
    label: 'Search',
    icon: Search,
    match: '/app/search',
    anyOf: ['project:read', 'file:read'],
  },
  {
    href: '/app/activity',
    label: 'Activity',
    icon: Activity,
    match: '/app/activity',
    anyOf: ['project:read', 'file:read'],
  },
  {
    href: '/app/notifications',
    label: 'Notifications',
    icon: Inbox,
    match: '/app/notifications',
    anyOf: ['notification:read'],
  },
  { href: '/app/inbox', label: 'Inbox', icon: Inbox, match: '/app/inbox', anyOf: ['message:read'] },
];

const SETTINGS_ITEMS: NavItem[] = [
  {
    href: '/app/settings',
    label: 'Overview',
    icon: Settings,
    match: '/app/settings',
    anyOf: ['tenant:settings:read', 'role:read'],
  },
  {
    href: '/app/settings/organization',
    label: 'Organization',
    icon: Building2,
    match: '/app/settings/organization',
    anyOf: ['tenant:settings:read'],
  },
  {
    href: '/app/departments',
    label: 'Departments',
    icon: Building2,
    match: '/app/departments',
    anyOf: ['department:read'],
  },
  {
    href: '/app/positions',
    label: 'Positions',
    icon: UserCog,
    match: '/app/positions',
    anyOf: ['position:read'],
  },
  {
    href: '/app/settings/services',
    label: 'Services',
    icon: Briefcase,
    match: '/app/settings/services',
    anyOf: ['service:read'],
  },
  {
    href: '/app/settings/roles',
    label: 'Roles',
    icon: UserCog,
    match: '/app/settings/roles',
    anyOf: ['role:read'],
  },
  {
    href: '/app/settings/permissions',
    label: 'Permissions',
    icon: ClipboardCheck,
    match: '/app/settings/permissions',
    anyOf: ['role:read', 'permission:assign'],
  },
  {
    href: '/app/finance',
    label: 'Finance',
    icon: CreditCard,
    match: '/app/finance',
    anyOf: ['finance:read'],
  },
  {
    href: '/app/settings/integrations',
    label: 'Integrations',
    icon: Handshake,
    match: '/app/settings/integrations',
    anyOf: ['integration:write', 'tenant:settings:write'],
  },
];

const CLIENT_ITEMS: NavItem[] = [
  {
    href: '/app/portal',
    label: 'Portal',
    icon: LayoutDashboard,
    match: '/app/portal',
    audience: 'CLIENT',
  },
  {
    href: '/app/progress',
    label: 'Progress',
    icon: Package,
    match: '/app/progress',
    anyOf: ['deliverable:read', 'project:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/projects',
    label: 'Projects',
    icon: FolderKanban,
    match: '/app/projects',
    anyOf: ['project:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/calendar',
    label: 'Meetings',
    icon: CalendarDays,
    match: '/app/calendar',
    anyOf: ['calendar:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/briefs',
    label: 'Briefs',
    icon: ScrollText,
    match: '/app/briefs',
    anyOf: ['brief:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/approvals',
    label: 'Approvals',
    icon: ClipboardCheck,
    match: '/app/approvals',
    anyOf: ['approval:read', 'approval:approve', 'deliverable:approve', 'content:approve'],
    audience: 'CLIENT',
  },
  {
    href: '/app/content-calendar',
    label: 'Social Studio',
    icon: CalendarRange,
    match: '/app/content-calendar',
    anyOf: ['content:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/branding',
    label: 'Branding Studio',
    icon: Palette,
    match: '/app/branding',
    anyOf: ['file:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/websites',
    label: 'Website Studio',
    icon: Globe2,
    match: '/app/websites',
    anyOf: ['file:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/support',
    label: 'Help Desk',
    icon: LifeBuoy,
    match: '/app/support',
    anyOf: ['ticket:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/reports',
    label: 'Reports',
    icon: FileText,
    match: '/app/reports',
    anyOf: ['report:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/notifications',
    label: 'Notifications',
    icon: Inbox,
    match: '/app/notifications',
    anyOf: ['notification:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/finance',
    label: 'Invoices',
    icon: CreditCard,
    match: '/app/finance',
    anyOf: ['invoice:read', 'finance:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/files',
    label: 'Files',
    icon: Files,
    match: '/app/files',
    anyOf: ['file:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/search',
    label: 'Search',
    icon: Search,
    match: '/app/search',
    anyOf: ['project:read', 'file:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/activity',
    label: 'Activity',
    icon: Activity,
    match: '/app/activity',
    anyOf: ['project:read', 'file:read'],
    audience: 'CLIENT',
  },
  {
    href: '/app/inbox',
    label: 'Messages',
    icon: Inbox,
    match: '/app/inbox',
    anyOf: ['message:read'],
    audience: 'CLIENT',
  },
];

function ownerNav(): NavGroup[] {
  return [
    { id: 'company', label: 'Company', items: COMPANY_ITEMS },
    { id: 'delivery', label: 'Delivery', items: DELIVERY_ITEMS },
    { id: 'settings', label: 'Settings', items: SETTINGS_ITEMS },
  ];
}

function leadNav(): NavGroup[] {
  return [
    { id: 'company', label: 'Company', items: COMPANY_ITEMS },
    { id: 'delivery', label: 'Delivery', items: DELIVERY_ITEMS },
  ];
}

function staffNav(): NavGroup[] {
  return [{ id: 'work', label: 'My work', items: STAFF_DELIVERY }];
}

function clientNav(): NavGroup[] {
  return [{ id: 'portal', label: 'Portal', items: CLIENT_ITEMS }];
}

const BY_ROLE: Record<ExperienceRole, NavGroup[]> = {
  PLATFORM_ADMIN: [
    {
      id: 'platform',
      label: 'Platform',
      items: [
        { href: '/app', label: 'Dashboard', icon: LayoutDashboard, match: '/app' },
        {
          href: '/app/platform/companies',
          label: 'Companies',
          icon: Building,
          match: '/app/platform/companies',
        },
        {
          href: '/app/platform/subscriptions',
          label: 'Subscriptions',
          icon: CreditCard,
          match: '/app/platform/subscriptions',
        },
        { href: '/app/platform/users', label: 'Users', icon: Users, match: '/app/platform/users' },
        {
          href: '/app/platform/analytics',
          label: 'Analytics',
          icon: BarChart3,
          match: '/app/platform/analytics',
        },
      ],
    },
  ],
  TENANT_ADMIN: ownerNav(),
  MANAGER: ownerNav(),
  ACCOUNT_MANAGER: leadNav(),
  CREATIVE_DIRECTOR: leadNav(),
  GRAPHIC_DESIGNER: staffNav(),
  VIDEO_EDITOR: staffNav(),
  PHOTOGRAPHER: staffNav(),
  WEB_DEVELOPER: staffNav(),
  MODERATOR: leadNav(),
  CLIENT: clientNav(),
};

function itemAllowed(item: NavItem, permissions: string[], audience: 'INTERNAL' | 'CLIENT') {
  if (item.audience && item.audience !== audience) return false;
  if (!item.anyOf?.length) return true;
  return hasAnyPermission(permissions, item.anyOf);
}

function filterGroups(
  groups: NavGroup[],
  permissions: string[],
  audience: 'INTERNAL' | 'CLIENT',
): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => itemAllowed(item, permissions, audience)),
    }))
    .filter((group) => group.items.length > 0);
}

/** Role-shell catalog (still used for settings index / legacy callers). */
export function getNavGroups(role: ExperienceRole): NavGroup[] {
  return BY_ROLE[role];
}

/** Permission + audience aware navigation. */
export function getNavGroupsForUser(user: AuthUser | null): NavGroup[] {
  const role = resolveExperienceRole(user);
  const permissions = user?.permissions ?? [];
  const audience = user?.audience === 'CLIENT' || isClientRole(role) ? 'CLIENT' : 'INTERNAL';
  return filterGroups(BY_ROLE[role], permissions, audience);
}

export function getCommandNavItems(role: ExperienceRole): NavItem[] {
  const seen = new Set<string>();
  return getNavGroups(role)
    .flatMap((g) => g.items)
    .filter((item) => {
      if (seen.has(item.href)) return false;
      seen.add(item.href);
      return true;
    });
}

export function getCommandNavItemsForUser(user: AuthUser | null): NavItem[] {
  const seen = new Set<string>();
  return getNavGroupsForUser(user)
    .flatMap((g) => g.items)
    .filter((item) => {
      if (seen.has(item.href)) return false;
      seen.add(item.href);
      return true;
    });
}

function pathAllowed(items: NavItem[], pathname: string): boolean {
  const path = pathname.split('?')[0] || '/app';
  return items.some((item) => {
    const base = item.match ?? item.href;
    if (base === '/app') return path === '/app' || path === '/app/';
    return path === base || path.startsWith(`${base}/`);
  });
}

/** Exact `/app` or prefix match for nested routes. */
export function canAccessPath(role: ExperienceRole, pathname: string): boolean {
  return pathAllowed(getCommandNavItems(role), pathname);
}

export function canAccessPathForUser(user: AuthUser | null, pathname: string): boolean {
  return pathAllowed(getCommandNavItemsForUser(user), pathname);
}

export function defaultHomePath(role: ExperienceRole): string {
  if (role === 'CLIENT') return '/app/portal';
  const first = getCommandNavItems(role)[0];
  return first?.href ?? '/app';
}

export function defaultHomePathForUser(user: AuthUser | null): string {
  const role = resolveExperienceRole(user);
  if (user?.audience === 'CLIENT' || isClientRole(role)) return '/app/portal';
  if (isStaffRole(role)) return '/app';
  if (isCompanyOwnerRole(role)) return '/app';
  const first = getCommandNavItemsForUser(user)[0];
  return first?.href ?? defaultHomePath(role);
}
