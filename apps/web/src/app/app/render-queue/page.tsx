'use client';

import { Layers } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage
      title="Render Queue"
      description="Exports and renders in flight."
      icon={Layers}
    />
  );
}
