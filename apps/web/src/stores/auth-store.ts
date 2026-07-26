'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { hasPermission } from '@hl/auth';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  tenantId: string | null;
  tenantSlug: string | null;
  roleScope: string;
  audience: 'INTERNAL' | 'CLIENT';
  roles: string[];
  permissions: string[];
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  setSession: (input: { accessToken: string; refreshToken: string; user: AuthUser }) => void;
  clearSession: () => void;
  can: (permission: string | string[], mode?: 'all' | 'any') => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      setSession: ({ accessToken, refreshToken, user }) =>
        set({
          accessToken,
          refreshToken,
          user: {
            ...user,
            roles: user.roles ?? [],
            audience: user.audience ?? 'INTERNAL',
          },
        }),
      clearSession: () => set({ accessToken: null, refreshToken: null, user: null }),
      can: (permission, mode = 'all') => {
        const perms = get().user?.permissions ?? [];
        return hasPermission(perms, permission, mode);
      },
    }),
    { name: 'hl-web-auth' },
  ),
);
