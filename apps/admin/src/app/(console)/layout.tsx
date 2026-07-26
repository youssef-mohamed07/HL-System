'use client';

import { AuthGate } from '@/components/auth-gate';
import { ConsoleShell } from '@/components/console-shell';

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <ConsoleShell>{children}</ConsoleShell>
    </AuthGate>
  );
}
