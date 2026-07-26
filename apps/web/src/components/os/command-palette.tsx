'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, Input } from '@hl/ui';
import {
  Search,
  Users,
  FolderKanban,
  CheckSquare,
  ScrollText,
  Package,
  LifeBuoy,
  CreditCard,
  Files,
  CalendarRange,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { useUiStore } from '@/stores/ui-store';
import { getCommandNavItemsForUser } from '@/lib/navigation';

type SearchHit = {
  type: string;
  id: string;
  title: string;
  subtitle?: string | null;
  href: string;
  status?: string | null;
};

type SearchResponse = {
  q: string;
  total: number;
  groups: Array<{ type: string; label: string; count: number }>;
  items: SearchHit[];
};

const TYPE_ICON: Record<string, LucideIcon> = {
  client: Users,
  project: FolderKanban,
  task: CheckSquare,
  brief: ScrollText,
  deliverable: Package,
  ticket: LifeBuoy,
  invoice: CreditCard,
  file: Files,
  content: CalendarRange,
  user: UserRound,
};

export function CommandPalette() {
  const open = useUiStore((s) => s.commandOpen);
  const setOpen = useUiStore((s) => s.setCommandOpen);
  const [q, setQ] = useState('');
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const nav = getCommandNavItemsForUser(user);
  const needle = q.trim();

  useEffect(() => {
    if (!open) setQ('');
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!useUiStore.getState().commandOpen);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  const search = useQuery({
    queryKey: ['global-search', needle, accessToken],
    enabled: open && Boolean(accessToken) && needle.length >= 2 && user?.roleScope !== 'PLATFORM',
    queryFn: () =>
      apiFetch<SearchResponse>(`/search?q=${encodeURIComponent(needle)}&limit=6`, {
        accessToken: accessToken!,
      }),
  });

  const items = useMemo(() => {
    const navItems = nav
      .filter((i) => !needle || i.label.toLowerCase().includes(needle.toLowerCase()))
      .slice(0, 8)
      .map((i) => ({
        key: `nav-${i.href}`,
        href: i.href,
        label: i.label,
        subtitle: 'Page',
        group: 'Navigate',
        icon: i.icon,
      }));

    const hitItems = (search.data?.items ?? []).map((h) => ({
      key: `${h.type}-${h.id}`,
      href: h.href,
      label: h.title,
      subtitle: h.subtitle ?? h.status ?? h.type,
      group: search.data?.groups.find((g) => g.type === h.type)?.label ?? h.type,
      icon: TYPE_ICON[h.type] ?? Search,
    }));

    return [...navItems, ...hitItems];
  }, [needle, nav, search.data]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search projects, tasks, files, invoices…"
            className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          />
          <kbd className="rounded-lg border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </div>
        <ul className="max-h-96 overflow-auto p-2">
          {needle.length >= 2 && search.isFetching ? (
            <li className="px-3 py-8 text-center text-sm text-muted-foreground">Searching…</li>
          ) : items.length === 0 ? (
            <li className="px-3 py-10 text-center text-sm text-muted-foreground">
              {needle.length < 2 ? 'Type at least 2 characters' : 'No matches'}
            </li>
          ) : (
            items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm transition hover:bg-accent"
                    onClick={() => {
                      setOpen(false);
                      router.push(item.href);
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-foreground">
                        {item.label}
                      </span>
                      {item.subtitle ? (
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {item.subtitle}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">{item.group}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
        {needle.length >= 2 ? (
          <div className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
            <button
              type="button"
              className="hover:text-foreground"
              onClick={() => {
                setOpen(false);
                router.push(`/app/search?q=${encodeURIComponent(needle)}`);
              }}
            >
              Open full results for “{needle}” →
            </button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
