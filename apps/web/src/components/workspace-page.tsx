'use client';

import type { LucideIcon } from 'lucide-react';
import { ModuleSurface } from '@/components/os/module-surface';

export function WorkspacePage({
  title,
  description,
  icon,
  moduleKey,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  backHref?: string;
  moduleKey?: string;
}) {
  const key =
    moduleKey ??
    (title.toLowerCase().includes('project')
      ? 'projects'
      : title.toLowerCase().includes('task')
        ? 'tasks'
        : title.toLowerCase().includes('deliverable')
          ? 'deliverables'
          : 'default');

  return <ModuleSurface title={title} description={description} icon={icon} moduleKey={key} />;
}
