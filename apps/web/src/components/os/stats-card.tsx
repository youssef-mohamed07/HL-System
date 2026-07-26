'use client';

import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@hl/ui';

export function StatsCard({
  label,
  value,
  delta,
  icon: Icon,
  delay = 0,
  className,
}: {
  label: string;
  value: string | number;
  delta?: string;
  icon?: LucideIcon;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2 }}
      className={cn(
        'rounded-[20px] border border-border/70 bg-card/80 p-5 shadow-premium glass',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">{value}</p>
          {delta ? <p className="mt-1 text-xs font-medium text-primary">{delta}</p> : null}
        </div>
        {Icon ? (
          <div className="rounded-2xl bg-primary/10 p-2.5 text-primary">
            <Icon className="h-4 w-4" />
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}

export function MetricCard({
  title,
  children,
  action,
  className,
  delay = 0,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -1 }}
      className={cn(
        'rounded-[20px] border border-border/70 bg-card/80 p-5 shadow-premium glass',
        className,
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </motion.section>
  );
}
