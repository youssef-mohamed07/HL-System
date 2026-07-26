'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UiState {
  sidebarCollapsed: boolean;
  sidebarWidth: number;
  /** Nav group ids the user collapsed (section accordion). */
  collapsedNavGroups: string[];
  commandOpen: boolean;
  notificationsOpen: boolean;
  mobileNavOpen: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  toggleSidebar: () => void;
  setSidebarWidth: (w: number) => void;
  toggleNavGroup: (groupId: string) => void;
  setNavGroupCollapsed: (groupId: string, collapsed: boolean) => void;
  setCommandOpen: (v: boolean) => void;
  setNotificationsOpen: (v: boolean) => void;
  setMobileNavOpen: (v: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      sidebarWidth: 264,
      collapsedNavGroups: [],
      commandOpen: false,
      notificationsOpen: false,
      mobileNavOpen: false,
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebar: () => {
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          set({ mobileNavOpen: !get().mobileNavOpen });
          return;
        }
        set({ sidebarCollapsed: !get().sidebarCollapsed });
      },
      setSidebarWidth: (sidebarWidth) =>
        set({ sidebarWidth: Math.min(320, Math.max(220, sidebarWidth)) }),
      toggleNavGroup: (groupId) => {
        const cur = get().collapsedNavGroups;
        set({
          collapsedNavGroups: cur.includes(groupId)
            ? cur.filter((id) => id !== groupId)
            : [...cur, groupId],
        });
      },
      setNavGroupCollapsed: (groupId, collapsed) => {
        const cur = get().collapsedNavGroups;
        const has = cur.includes(groupId);
        if (collapsed && !has) set({ collapsedNavGroups: [...cur, groupId] });
        if (!collapsed && has) set({ collapsedNavGroups: cur.filter((id) => id !== groupId) });
      },
      setCommandOpen: (commandOpen) => set({ commandOpen }),
      setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),
      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
    }),
    {
      name: 'hl-ui',
      partialize: (s) => ({
        sidebarCollapsed: s.sidebarCollapsed,
        sidebarWidth: s.sidebarWidth,
        collapsedNavGroups: s.collapsedNavGroups,
      }),
    },
  ),
);
