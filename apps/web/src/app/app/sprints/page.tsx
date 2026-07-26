'use client';

import { Rocket } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage
      title="Sprints"
      description="Development cycles tied to client projects."
      icon={Rocket}
    />
  );
}
