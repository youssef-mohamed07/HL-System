'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, PanelLeftClose, PanelLeft } from 'lucide-react';
import { Button, Tooltip, TooltipContent, TooltipTrigger, ScrollArea, cn } from '@hl/ui';
import { EXPERIENCE_LABELS, type ExperienceRole } from '@/lib/agency-experience';
import { getNavGroupsForUser } from '@/lib/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { useUiStore } from '@/stores/ui-store';

function navActive(pathname: string, href: string) {
  if (href === '/app') return pathname === '/app';
  if (href === '/app/settings') return pathname === '/app/settings';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({
  role,
  tenantSlug,
  collapsed,
  width,
  showCollapseControl = true,
}: {
  role: ExperienceRole;
  tenantSlug?: string | null;
  collapsed: boolean;
  width: number;
  /** Hide in mobile sheet (topbar already toggles). */
  showCollapseControl?: boolean;
}) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const groups = getNavGroupsForUser(user);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const collapsedNavGroups = useUiStore((s) => s.collapsedNavGroups);
  const toggleNavGroup = useUiStore((s) => s.toggleNavGroup);
  const setNavGroupCollapsed = useUiStore((s) => s.setNavGroupCollapsed);

  // Keep the group that owns the active route open.
  useEffect(() => {
    for (const group of getNavGroupsForUser(user)) {
      const hasActive = group.items.some((item) => navActive(pathname, item.href));
      if (hasActive) setNavGroupCollapsed(group.id, false);
    }
  }, [pathname, user, setNavGroupCollapsed]);

  const railW = collapsed ? 72 : width;

  return (
    <aside
      style={{ width: railW }}
      className="relative flex h-full flex-col overflow-hidden rounded-[22px] border border-sidebar-border/70 bg-sidebar/90 shadow-premium glass transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      <div
        className={cn(
          'flex items-center gap-2.5 border-b border-sidebar-border/50 px-3 pb-3 pt-4',
          collapsed && 'flex-col gap-2 px-2',
        )}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl gradient-brand text-sm font-bold text-white shadow-sm">
          HL
        </div>
        <AnimatePresence initial={false}>
          {!collapsed ? (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              className="min-w-0 flex-1 overflow-hidden"
            >
              <p className="truncate text-sm font-semibold tracking-tight">HighLevel</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {tenantSlug ?? 'platform'} · {EXPERIENCE_LABELS[role]}
              </p>
            </motion.div>
          ) : null}
        </AnimatePresence>
        {showCollapseControl ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground"
                onClick={toggleSidebar}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {collapsed ? (
                  <PanelLeft className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">{collapsed ? 'Expand' : 'Collapse'}</TooltipContent>
          </Tooltip>
        ) : null}
      </div>

      <ScrollArea className="flex-1 px-2 py-3">
        <div className="space-y-3">
          {groups.map((group) => {
            const sectionCollapsed = !collapsed && collapsedNavGroups.includes(group.id);
            const hasActive = group.items.some((item) => navActive(pathname, item.href));

            return (
              <div key={group.id}>
                {collapsed ? (
                  <div className="mx-auto mb-1.5 h-px w-7 bg-border/80" />
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleNavGroup(group.id)}
                    className={cn(
                      'mb-1 flex w-full items-center gap-1 rounded-lg px-2.5 py-1 text-left transition hover:bg-muted/50',
                      hasActive && 'text-foreground',
                    )}
                    aria-expanded={!sectionCollapsed}
                  >
                    <span className="flex-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      {group.label}
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 text-muted-foreground/80 transition-transform duration-200',
                        sectionCollapsed && '-rotate-90',
                      )}
                    />
                  </button>
                )}

                <AnimatePresence initial={false}>
                  {!sectionCollapsed || collapsed ? (
                    <motion.nav
                      key={`${group.id}-items`}
                      initial={collapsed ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-0.5 pb-0.5">
                        {group.items.map((item) => {
                          const active = navActive(pathname, item.href);
                          const Icon = item.icon;
                          const link = (
                            <Link
                              href={item.href}
                              className={cn(
                                'relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition-colors',
                                collapsed && 'justify-center px-0 py-2.5',
                                active
                                  ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                                  : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                              )}
                            >
                              {active ? (
                                <motion.span
                                  layoutId="os-nav-active"
                                  className="absolute inset-0 rounded-xl bg-sidebar-accent"
                                  transition={{
                                    type: 'spring',
                                    stiffness: 420,
                                    damping: 34,
                                  }}
                                />
                              ) : null}
                              <Icon className="relative z-10 h-4 w-4 shrink-0" />
                              {!collapsed ? (
                                <span className="relative z-10 truncate">{item.label}</span>
                              ) : null}
                            </Link>
                          );

                          if (collapsed) {
                            return (
                              <Tooltip key={`${item.href}-${item.label}`}>
                                <TooltipTrigger asChild>{link}</TooltipTrigger>
                                <TooltipContent side="right" sideOffset={8}>
                                  {item.label}
                                </TooltipContent>
                              </Tooltip>
                            );
                          }

                          return <div key={`${item.href}-${item.label}`}>{link}</div>;
                        })}
                      </div>
                    </motion.nav>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </aside>
  );
}
