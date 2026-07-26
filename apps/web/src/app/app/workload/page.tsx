'use client';

import { Gauge } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage
      title="Workload"
      description="Who is overloaded, who has capacity."
      icon={Gauge}
    />
  );
}
