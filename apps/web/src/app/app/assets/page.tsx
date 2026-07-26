'use client';

import { Image } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage title="Assets" description="Design assets and brand libraries." icon={Image} />
  );
}
