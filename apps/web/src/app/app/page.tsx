'use client';

import { RoleDashboard } from '@/components/dashboard/role-dashboard';
import { resolveExperienceRole } from '@/lib/agency-experience';
import { useAuthStore } from '@/stores/auth-store';

export default function AppDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const role = resolveExperienceRole(user);

  return <RoleDashboard role={role} firstName={user?.firstName} />;
}
