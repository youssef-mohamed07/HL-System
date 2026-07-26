'use client';

import { UsersRound } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage
      title="Team"
      description="People, skills, availability, and current load."
      icon={UsersRound}
    />
  );
}
