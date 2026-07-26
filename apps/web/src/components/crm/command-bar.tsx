'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, Input } from '@hl/ui';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';

const STATIC = [
  { href: '/app', label: 'Dashboard', group: 'Navigate' },
  { href: '/app/clients', label: 'Clients', group: 'Navigate' },
  { href: '/app/crm/deals', label: 'Deals', group: 'Navigate' },
  { href: '/app/meetings', label: 'Meetings', group: 'Navigate' },
  { href: '/app/crm/companies', label: 'Companies', group: 'Navigate' },
  { href: '/app/settings/organization', label: 'Organization', group: 'Settings' },
];

export function CrmCommandBar() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const clients = useQuery({
    queryKey: ['crm-command-clients', q, accessToken],
    enabled: open && Boolean(accessToken) && q.trim().length >= 1,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string; companyName?: string }>>(
        `/crm/clients?limit=8&search=${encodeURIComponent(q.trim())}`,
        { accessToken: accessToken! },
      ),
  });

  const items = useMemo(() => {
    const nav = STATIC.filter((i) => i.label.toLowerCase().includes(q.toLowerCase()));
    const clientItems = (clients.data?.items ?? []).map((c) => ({
      href: `/app/clients/${c.id}`,
      label: c.companyName ? `${c.name} · ${c.companyName}` : c.name,
      group: 'Clients',
    }));
    return [...nav, ...clientItems];
  }, [q, clients.data]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden rounded-md border border-border bg-card px-3 py-1.5 text-left text-sm text-muted-foreground shadow-sm transition hover:border-primary/30 md:block"
      >
        Search <kbd className="ml-3 rounded bg-slate-100 px-1.5 text-xs">⌘K</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg p-0 overflow-hidden">
          <div className="border-b border-border/60 p-3">
            <Input
              autoFocus
              placeholder="Jump to clients, deals, meetings…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <ul className="max-h-80 overflow-auto p-2">
            {items.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-muted-foreground">No matches</li>
            ) : (
              items.map((item) => (
                <li key={`${item.group}-${item.href}`}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-primary/10"
                    onClick={() => {
                      setOpen(false);
                      setQ('');
                      router.push(item.href);
                    }}
                  >
                    <span className="text-foreground">{item.label}</span>
                    <span className="text-xs text-muted-foreground">{item.group}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
