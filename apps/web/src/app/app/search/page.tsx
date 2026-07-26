'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Badge, Input, NativeSelect } from '@hl/ui';
import { Search } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';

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

type SearchMeta = {
  types: Array<{ key: string; label: string }>;
};

export default function SearchPage() {
  const params = useSearchParams();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [q, setQ] = useState(params.get('q') ?? '');
  const [type, setType] = useState(params.get('types') ?? '');

  const meta = useQuery({
    queryKey: ['search-meta', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<SearchMeta>('/search/meta', { accessToken: accessToken! }),
  });

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (type) p.set('types', type);
    p.set('limit', '12');
    return p.toString();
  }, [q, type]);

  const results = useQuery({
    queryKey: ['global-search-page', qs, accessToken],
    enabled: Boolean(accessToken) && q.trim().length >= 2,
    queryFn: () => apiFetch<SearchResponse>(`/search?${qs}`, { accessToken: accessToken! }),
  });

  const grouped = useMemo(() => {
    const map = new Map<string, SearchHit[]>();
    for (const item of results.data?.items ?? []) {
      const list = map.get(item.type) ?? [];
      list.push(item);
      map.set(item.type, list);
    }
    return map;
  }, [results.data]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Search"
        description="Find clients, projects, tasks, briefs, tickets, invoices, files, and content."
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search the agency…"
            className="pl-9"
          />
        </div>
        <NativeSelect value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {(meta.data?.types ?? []).map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatsCard label="Results" value={String(results.data?.total ?? 0)} />
        <StatsCard label="Groups" value={String(results.data?.groups?.length ?? 0)} delay={0.04} />
        <StatsCard label="Query" value={q.trim().length >= 2 ? q.trim() : '—'} delay={0.08} />
      </div>

      {q.trim().length < 2 ? (
        <p className="text-sm text-muted-foreground">Type at least 2 characters to search.</p>
      ) : results.isLoading ? (
        <p className="text-sm text-muted-foreground">Searching…</p>
      ) : !results.data?.total ? (
        <p className="text-sm text-muted-foreground">No matches for “{q.trim()}”.</p>
      ) : (
        <div className="space-y-6">
          {(results.data.groups ?? []).map((group) => (
            <MetricCard key={group.type} title={`${group.label} (${group.count})`}>
              <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border">
                {(grouped.get(group.type) ?? []).map((hit) => (
                  <Link
                    key={`${hit.type}-${hit.id}`}
                    href={hit.href}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-muted/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{hit.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {hit.subtitle ?? hit.type}
                      </p>
                    </div>
                    {hit.status ? <Badge variant="secondary">{hit.status}</Badge> : null}
                  </Link>
                ))}
              </div>
            </MetricCard>
          ))}
        </div>
      )}
    </div>
  );
}
