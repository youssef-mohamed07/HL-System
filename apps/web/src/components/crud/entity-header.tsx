'use client';

import type { ReactNode } from 'react';
import { PageHeader } from '@/components/os/page-header';

export interface EntityHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function EntityHeader({ title, description, actions }: EntityHeaderProps) {
  return <PageHeader title={title} description={description} actions={actions} />;
}
