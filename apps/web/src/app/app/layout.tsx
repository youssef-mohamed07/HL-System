'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { canAccessPathForUser, defaultHomePathForUser } from '@/lib/navigation';
import { useAuthStore } from '@/stores/auth-store';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!accessToken) {
      router.replace('/login');
      return;
    }
    if (!canAccessPathForUser(user, pathname)) {
      router.replace(defaultHomePathForUser(user));
    }
  }, [accessToken, user, pathname, router]);

  if (!accessToken) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Checking session…
      </div>
    );
  }

  if (!canAccessPathForUser(user, pathname)) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Redirecting…
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
