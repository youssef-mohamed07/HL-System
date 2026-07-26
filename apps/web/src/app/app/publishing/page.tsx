'use client';

import { Rocket } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage
      title="Publishing"
      description="Scheduled and draft posts ready to ship."
      icon={Rocket}
    />
  );
}
