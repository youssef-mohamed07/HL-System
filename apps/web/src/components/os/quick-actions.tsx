'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

export function QuickActions({
  actions,
}: {
  actions: Array<{ href: string; label: string; icon: LucideIcon }>;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {actions.map((action, i) => {
        const Icon = action.icon;
        return (
          <motion.div
            key={action.href + action.label}
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.985 }}
          >
            <Link
              href={action.href}
              className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/60 px-3.5 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/30 hover:bg-primary/5"
              style={{ transitionDelay: `${i * 20}ms` }}
            >
              <span className="rounded-[20px] bg-primary/10 p-2 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              {action.label}
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
