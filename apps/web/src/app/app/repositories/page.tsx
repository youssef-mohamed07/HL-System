'use client';

import { GitBranch } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage
      title="Repositories"
      description="Code linked to agency projects."
      icon={GitBranch}
    />
  );
}
