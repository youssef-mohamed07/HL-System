'use client';

import { Landmark } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage
      title="Company"
      description="Agency profile, branding, and legal details."
      icon={Landmark}
    />
  );
}
