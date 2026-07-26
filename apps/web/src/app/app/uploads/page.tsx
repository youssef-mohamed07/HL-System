'use client';

import { Upload } from 'lucide-react';
import { WorkspacePage } from '@/components/workspace-page';

export default function Page() {
  return (
    <WorkspacePage
      title="Uploads"
      description="Incoming photo and media transfers."
      icon={Upload}
    />
  );
}
