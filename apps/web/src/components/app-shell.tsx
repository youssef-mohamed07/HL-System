'use client';

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { Sheet, SheetContent } from '@hl/ui';
import { useAuthStore } from '@/stores/auth-store';
import { useUiStore } from '@/stores/ui-store';
import { resolveExperienceRole } from '@/lib/agency-experience';
import { Sidebar } from '@/components/os/sidebar';
import { Topbar } from '@/components/os/topbar';
import { CommandPalette } from '@/components/os/command-palette';
import { NotificationPanel } from '@/components/os/notification-panel';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const role = resolveExperienceRole(user);
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const width = useUiStore((s) => s.sidebarWidth);
  const setSidebarWidth = useUiStore((s) => s.setSidebarWidth);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const dragging = useRef(false);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname, setMobileNavOpen]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current || collapsed) return;
      setSidebarWidth(e.clientX - 12);
    };
    const onUp = () => {
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [collapsed, setSidebarWidth]);

  const sidebarW = collapsed ? 72 : width;

  return (
    <div className="min-h-screen bg-background">
      <CommandPalette />
      <NotificationPanel />

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-[288px] border-0 bg-transparent p-3 shadow-none">
          <div className="h-full">
            <Sidebar
              role={role}
              tenantSlug={user?.tenantSlug}
              collapsed={false}
              width={264}
              showCollapseControl={false}
            />
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-h-screen gap-3 p-3 md:p-4">
        <div
          className="relative hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:block"
          style={{ width: sidebarW }}
        >
          <div
            className="fixed bottom-4 top-4 z-40 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: sidebarW, left: 16 }}
          >
            <Sidebar
              role={role}
              tenantSlug={user?.tenantSlug}
              collapsed={collapsed}
              width={width}
            />
            {!collapsed ? (
              <button
                type="button"
                aria-label="Resize sidebar"
                className="absolute -right-1 top-0 z-50 h-full w-2 cursor-col-resize"
                onMouseDown={() => {
                  dragging.current = true;
                  document.body.style.cursor = 'col-resize';
                  document.body.style.userSelect = 'none';
                }}
              />
            ) : null}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Topbar />
          <AnimatePresence mode="wait">
            <motion.main
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="min-h-[calc(100vh-6.5rem)] rounded-[20px] border border-border/60 bg-card/40 p-4 shadow-premium glass md:p-8"
            >
              {children}
            </motion.main>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
