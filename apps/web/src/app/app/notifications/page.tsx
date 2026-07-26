'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Checkbox, NativeSelect, cn } from '@hl/ui';
import {
  Bell,
  BellRing,
  Calendar,
  CheckCheck,
  ClipboardList,
  FileText,
  LifeBuoy,
  Mail,
  MessageSquare,
  Radio,
  Receipt,
  Settings2,
  Slack,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { getRealtimeSocket } from '@/lib/realtime';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { StatsCard } from '@/components/os/stats-card';

type Notification = {
  id: string;
  type: string;
  title: string;
  body?: string | null;
  channel?: string;
  linkUrl?: string | null;
  readAt?: string | null;
  createdAt: string;
};

type Preference = {
  id: string;
  channel: string;
  cadence: string;
  enabled: boolean;
  topics?: Record<string, boolean> | null;
};

type Meta = {
  topics: Array<{ key: string; label: string; group: string }>;
  channels: Array<{ key: string; label: string; status: string }>;
  cadences: Array<{ key: string; label: string }>;
};

type Digest = {
  id: string;
  cadence: string;
  title: string;
  itemCount: number;
  sentAt?: string | null;
  createdAt: string;
};

type Tab = 'inbox' | 'preferences';

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function topicIcon(type: string) {
  const prefix = type.split('.')[0];
  switch (prefix) {
    case 'task':
      return ClipboardList;
    case 'ticket':
      return LifeBuoy;
    case 'invoice':
    case 'finance':
      return Receipt;
    case 'meeting':
      return Calendar;
    case 'approval':
    case 'deliverable':
    case 'brief':
      return FileText;
    case 'message':
    case 'comment':
      return MessageSquare;
    default:
      return Bell;
  }
}

function channelIcon(channel: string) {
  switch (channel) {
    case 'EMAIL':
      return Mail;
    case 'SLACK':
      return Slack;
    case 'WHATSAPP':
      return MessageSquare;
    default:
      return BellRing;
  }
}

function topicEnabled(topics: Record<string, boolean> | null | undefined, key: string) {
  if (!topics || Object.keys(topics).length === 0) return true;
  if (key in topics) return topics[key] !== false;
  return true;
}

function buildTopicsMap(
  allKeys: string[],
  current: Record<string, boolean> | null | undefined,
  key: string,
  enabled: boolean,
) {
  const base: Record<string, boolean> = {};
  for (const k of allKeys) {
    base[k] = topicEnabled(current, k);
  }
  base[key] = enabled;
  return base;
}

export default function NotificationsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('notification:write'));
  const qc = useQueryClient();

  const [tab, setTab] = useState<Tab>('inbox');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [live, setLive] = useState(false);
  const [prefChannel, setPrefChannel] = useState('IN_APP');
  const [showTools, setShowTools] = useState(false);

  const meta = useQuery({
    queryKey: ['notifications-meta', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Meta>('/notifications/meta', { accessToken: accessToken! }),
  });

  const list = useQuery({
    queryKey: ['notifications', accessToken, unreadOnly, typeFilter],
    enabled: Boolean(accessToken),
    queryFn: () => {
      const q = new URLSearchParams();
      if (unreadOnly) q.set('unreadOnly', 'true');
      if (typeFilter) q.set('type', typeFilter);
      return apiFetch<Notification[]>(`/notifications?${q}`, { accessToken: accessToken! });
    },
  });

  const prefs = useQuery({
    queryKey: ['notification-prefs', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Preference[]>('/notifications/preferences', { accessToken: accessToken! }),
  });

  const digests = useQuery({
    queryKey: ['notification-digests', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Digest[]>('/notifications/digests', { accessToken: accessToken! }),
  });

  useEffect(() => {
    if (!accessToken) return;
    const socket = getRealtimeSocket(accessToken);
    const onConnect = () => setLive(true);
    const onDisconnect = () => setLive(false);
    const onNew = () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
      void qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    };
    if (socket.connected) onConnect();
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('notification:new', onNew);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('notification:new', onNew);
    };
  }, [accessToken, qc]);

  const topicLabel = useMemo(() => {
    const map = new Map<string, { label: string; group: string }>();
    for (const t of meta.data?.topics ?? []) map.set(t.key, t);
    return map;
  }, [meta.data?.topics]);

  const groups = useMemo(() => {
    const set = new Set((meta.data?.topics ?? []).map((t) => t.group));
    return ['ALL', ...Array.from(set).sort()];
  }, [meta.data?.topics]);

  const filtered = useMemo(() => {
    const rows = list.data ?? [];
    if (groupFilter === 'ALL') return rows;
    return rows.filter((n) => topicLabel.get(n.type)?.group === groupFilter);
  }, [list.data, groupFilter, topicLabel]);

  const unreadCount = useMemo(() => (list.data ?? []).filter((n) => !n.readAt).length, [list.data]);

  const activePref = useMemo(
    () => prefs.data?.find((p) => p.channel === prefChannel) ?? null,
    [prefs.data, prefChannel],
  );

  const topicKeys = useMemo(() => (meta.data?.topics ?? []).map((t) => t.key), [meta.data?.topics]);

  const topicsByGroup = useMemo(() => {
    const map = new Map<string, Meta['topics']>();
    for (const t of meta.data?.topics ?? []) {
      if (!map.has(t.group)) map.set(t.group, []);
      map.get(t.group)!.push(t);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [meta.data?.topics]);

  const invalidateInbox = () => {
    void qc.invalidateQueries({ queryKey: ['notifications'] });
    void qc.invalidateQueries({ queryKey: ['notifications-unread'] });
  };

  const markAll = useMutation({
    mutationFn: () =>
      apiFetch('/notifications/read-all', { method: 'POST', accessToken: accessToken! }),
    onSuccess: invalidateInbox,
  });

  const markOne = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/notifications/${id}/read`, { method: 'POST', accessToken: accessToken! }),
    onSuccess: invalidateInbox,
  });

  const savePref = useMutation({
    mutationFn: (p: {
      channel: string;
      cadence: string;
      enabled: boolean;
      topics?: Record<string, boolean>;
    }) =>
      apiFetch('/notifications/preferences', {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify(p),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notification-prefs'] }),
  });

  const runDigest = useMutation({
    mutationFn: (cadence: 'DAILY' | 'WEEKLY') =>
      apiFetch('/notifications/digests/run', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ cadence }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['notification-digests'] });
      invalidateInbox();
    },
  });

  const seedDemo = useMutation({
    mutationFn: () =>
      apiFetch('/notifications/demo/seed', { method: 'POST', accessToken: accessToken! }),
    onSuccess: invalidateInbox,
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Workspace"
        title="Notification Center"
        description="Realtime in-app alerts, email digests, topic preferences, and Slack / WhatsApp ready stubs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className={cn(
                live
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700'
                  : 'text-muted-foreground',
              )}
            >
              <Radio className="mr-1.5 h-3 w-3" />
              {live ? 'Realtime live' : 'Connecting…'}
            </Badge>
            <Button size="sm" variant="outline" onClick={() => markAll.mutate()}>
              <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
              Mark all read
            </Button>
            {canWrite ? (
              <Button size="sm" variant="ghost" onClick={() => setShowTools((v) => !v)}>
                <Wrench className="mr-1.5 h-3.5 w-3.5" />
                Tools
              </Button>
            ) : null}
          </div>
        }
      />

      {showTools && canWrite ? (
        <div className="flex flex-wrap gap-2 rounded-[20px] border border-border/70 bg-muted/30 px-4 py-3">
          <Button size="sm" variant="outline" onClick={() => runDigest.mutate('DAILY')}>
            Run daily digest
          </Button>
          <Button size="sm" variant="outline" onClick={() => runDigest.mutate('WEEKLY')}>
            Run weekly digest
          </Button>
          <Button size="sm" variant="outline" onClick={() => seedDemo.mutate()}>
            Seed demo alerts
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="Unread"
          value={unreadCount}
          delta={`${list.data?.length ?? 0} in inbox`}
          icon={Bell}
        />
        <StatsCard
          label="Realtime"
          value={live ? 'On' : '…'}
          delta="Socket connection"
          icon={Radio}
          delay={0.04}
        />
        <StatsCard
          label="Channels on"
          value={(prefs.data ?? []).filter((p) => p.enabled).length}
          delta="of 4 channels"
          icon={Settings2}
          delay={0.08}
        />
        <StatsCard
          label="Digests"
          value={digests.data?.length ?? 0}
          delta="Daily / weekly runs"
          icon={Mail}
          delay={0.12}
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['inbox', 'Inbox'],
            ['preferences', 'Channels & topics'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-medium transition',
              tab === key
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'inbox' ? (
        <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <section className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setUnreadOnly((v) => !v)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium transition',
                  unreadOnly
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                Unread only
              </button>
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setGroupFilter(g);
                    setTypeFilter('');
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium transition',
                    groupFilter === g
                      ? 'border-primary/40 bg-primary/10 text-primary'
                      : 'border-border/70 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {g === 'ALL' ? 'All groups' : g}
                </button>
              ))}
              <NativeSelect
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-8 w-auto min-w-[160px] rounded-full"
              >
                <option value="">All topics</option>
                {(meta.data?.topics ?? []).map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-2">
              {filtered.map((n) => {
                const Icon = topicIcon(n.type);
                const metaTopic = topicLabel.get(n.type);
                const unread = !n.readAt;
                return (
                  <button
                    key={n.id}
                    type="button"
                    className={cn(
                      'flex w-full items-start gap-4 rounded-[20px] border px-4 py-4 text-left transition',
                      unread
                        ? 'border-primary/30 bg-primary/5'
                        : 'border-border/70 bg-card/50 hover:bg-muted/30',
                    )}
                    onClick={() => {
                      if (unread) markOne.mutate(n.id);
                      if (n.linkUrl) window.location.href = n.linkUrl;
                    }}
                  >
                    <span
                      className={cn(
                        'mt-0.5 rounded-2xl p-2.5',
                        unread ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-semibold leading-snug">{n.title}</p>
                        <div className="flex shrink-0 items-center gap-2">
                          {unread ? <Badge>New</Badge> : null}
                          <span className="text-xs text-muted-foreground">
                            {relativeTime(n.createdAt)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {metaTopic?.label ?? n.type}
                        {metaTopic?.group ? ` · ${metaTopic.group}` : ''}
                        {' · '}
                        {n.channel ?? 'IN_APP'}
                      </p>
                      {n.body ? (
                        <p className="mt-2 text-sm leading-relaxed text-foreground/90">{n.body}</p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
              {filtered.length === 0 ? (
                <div className="rounded-[22px] border border-dashed border-border/80 px-6 py-14 text-center">
                  <p className="text-sm text-muted-foreground">No notifications in this filter.</p>
                </div>
              ) : null}
            </div>
          </section>

          <aside className="h-fit space-y-4 xl:sticky xl:top-24">
            <div className="rounded-[22px] border border-border/70 bg-card/70 p-5">
              <h3 className="text-sm font-semibold">Channels snapshot</h3>
              <ul className="mt-3 space-y-2">
                {(prefs.data ?? []).map((p) => {
                  const Icon = channelIcon(p.channel);
                  const metaCh = meta.data?.channels.find((c) => c.key === p.channel);
                  return (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border/60 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {metaCh?.label ?? p.channel}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {p.enabled ? p.cadence.replaceAll('_', ' ') : 'Off'}
                            {metaCh?.status === 'ready' ? ' · stub' : ''}
                          </p>
                        </div>
                      </div>
                      <Badge variant={p.enabled ? 'default' : 'secondary'}>
                        {p.enabled ? 'On' : 'Off'}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
              <Button
                className="mt-4 w-full"
                size="sm"
                variant="outline"
                onClick={() => setTab('preferences')}
              >
                Manage channels & topics
              </Button>
            </div>

            <div className="rounded-[22px] border border-border/70 bg-card/70 p-5">
              <h3 className="text-sm font-semibold">Recent digests</h3>
              <ul className="mt-3 space-y-2">
                {(digests.data ?? []).slice(0, 5).map((d) => (
                  <li key={d.id} className="rounded-xl border border-border/60 px-3 py-2.5 text-sm">
                    <p className="font-medium">{d.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {d.cadence} · {d.itemCount} items ·{' '}
                      {d.sentAt ? relativeTime(d.sentAt) : 'queued'}
                    </p>
                  </li>
                ))}
                {(digests.data ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No digests yet. Enable Email daily/weekly, then run from Tools.
                  </p>
                ) : null}
              </ul>
            </div>
          </aside>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
          <aside className="space-y-2">
            {(prefs.data ?? []).map((p) => {
              const Icon = channelIcon(p.channel);
              const metaCh = meta.data?.channels.find((c) => c.key === p.channel);
              const active = prefChannel === p.channel;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPrefChannel(p.channel)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-[18px] border px-4 py-3 text-left transition',
                    active
                      ? 'border-primary/40 bg-primary/5'
                      : 'border-border/70 hover:border-primary/25',
                  )}
                >
                  <Icon className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{metaCh?.label ?? p.channel}</p>
                      <Badge variant={p.enabled ? 'default' : 'secondary'}>
                        {p.enabled ? 'On' : 'Off'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {metaCh?.status === 'ready' ? 'Integration ready (stub)' : 'Live delivery'}
                      {' · '}
                      {p.cadence.replaceAll('_', ' ')}
                    </p>
                  </div>
                </button>
              );
            })}
          </aside>

          <section className="space-y-5 rounded-[22px] border border-border/70 bg-card/70 p-5">
            {activePref ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">
                      {meta.data?.channels.find((c) => c.key === activePref.channel)?.label ??
                        activePref.channel}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      You control cadence and which topics land on this channel.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={activePref.enabled ? 'default' : 'outline'}
                    disabled={!canWrite || savePref.isPending}
                    onClick={() =>
                      savePref.mutate({
                        channel: activePref.channel,
                        cadence: activePref.cadence,
                        enabled: !activePref.enabled,
                        topics: (activePref.topics as Record<string, boolean>) ?? {},
                      })
                    }
                  >
                    {activePref.enabled ? 'Enabled' : 'Disabled'}
                  </Button>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Cadence</p>
                  <NativeSelect
                    className="h-10 max-w-xs"
                    value={activePref.cadence}
                    disabled={!canWrite}
                    onChange={(e) =>
                      savePref.mutate({
                        channel: activePref.channel,
                        cadence: e.target.value,
                        enabled: activePref.enabled,
                        topics: (activePref.topics as Record<string, boolean>) ?? {},
                      })
                    }
                  >
                    {(meta.data?.cadences ?? []).map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </NativeSelect>
                  {activePref.channel === 'EMAIL' ? (
                    <p className="text-xs text-muted-foreground">
                      Daily / weekly digests collect in-app items and email you a summary.
                    </p>
                  ) : null}
                  {activePref.channel === 'SLACK' || activePref.channel === 'WHATSAPP' ? (
                    <p className="text-xs text-muted-foreground">
                      Stub channel — enabling logs stub deliveries until OAuth is connected.
                    </p>
                  ) : null}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">Topics</p>
                    {canWrite ? (
                      <button
                        type="button"
                        className="text-xs font-medium text-primary hover:underline"
                        onClick={() => {
                          const allOn = Object.fromEntries(topicKeys.map((k) => [k, true]));
                          savePref.mutate({
                            channel: activePref.channel,
                            cadence: activePref.cadence,
                            enabled: activePref.enabled,
                            topics: allOn,
                          });
                        }}
                      >
                        Enable all
                      </button>
                    ) : null}
                  </div>
                  {topicsByGroup.map(([group, topics]) => (
                    <div key={group} className="rounded-[18px] border border-border/60 px-4 py-3">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {group}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {topics.map((t) => {
                          const on = topicEnabled(
                            activePref.topics as Record<string, boolean>,
                            t.key,
                          );
                          return (
                            <label
                              key={t.key}
                              className={cn(
                                'flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-sm',
                                on ? 'bg-primary/5' : 'opacity-70',
                                !canWrite && 'cursor-default',
                              )}
                            >
                              <Checkbox
                                checked={on}
                                disabled={!canWrite || savePref.isPending}
                                onCheckedChange={(v) => {
                                  const topicsMap = buildTopicsMap(
                                    topicKeys,
                                    activePref.topics as Record<string, boolean>,
                                    t.key,
                                    Boolean(v),
                                  );
                                  savePref.mutate({
                                    channel: activePref.channel,
                                    cadence: activePref.cadence,
                                    enabled: activePref.enabled,
                                    topics: topicsMap,
                                  });
                                }}
                              />
                              <span>{t.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Loading preferences…</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
