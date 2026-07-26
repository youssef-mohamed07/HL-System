'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ClientProgressView } from '@/components/delivery/client-progress';

function ProgressInner() {
  const params = useSearchParams();
  const projectId = params.get('project');
  return <ClientProgressView projectId={projectId} />;
}

export default function ProgressPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
          Loading progress…
        </div>
      }
    >
      <ProgressInner />
    </Suspense>
  );
}
