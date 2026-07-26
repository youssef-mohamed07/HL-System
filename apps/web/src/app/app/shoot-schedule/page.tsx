'use client';

import { Camera } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage title="Shoot Schedule" description="Booked shoots and prep." icon={Camera} />
  );
}
