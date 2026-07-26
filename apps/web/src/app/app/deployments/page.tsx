'use client';

import { Layers } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage
      title="Deployments"
      description="Staging and production releases."
      icon={Layers}
    />
  );
}
