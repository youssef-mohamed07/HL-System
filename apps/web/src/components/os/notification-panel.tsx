'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Button,
  Badge,
} from '@hl/ui';
import { useUiStore } from '@/stores/ui-store';
import { useAuthStore } from '@/stores/auth-store';
import { apiFetch } from '@/lib/api';
import { getRealtimeSocket } from '@/lib/realtime';

type Notification = {
  id: string;
  type?: string;
  title: string;
  body?: string | null;
  createdAt: string;
  readAt?: string | null;
  linkUrl?: string | null;
};

export function NotificationPanel() {
  const open = useUiStore((s) => s.notificationsOpen);
  const setOpen = useUiStore((s) => s.setNotificationsOpen);
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();

  const notifications = useQuery({
    queryKey: ['notifications', accessToken],
    enabled: Boolean(accessToken) && open,
    queryFn: () =>
      apiFetch<Notification[]>('/notifications?unreadOnly=false', { accessToken: accessToken! }),
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (!accessToken || !open) return;
    const socket = getRealtimeSocket(accessToken);
    const onNew = () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
      void qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    };
    socket.on('notification:new', onNew);
    return () => {
      socket.off('notification:new', onNew);
    };
  }, [accessToken, open, qc]);

  const markAll = useMutation({
    mutationFn: () =>
      apiFetch('/notifications/read-all', { method: 'POST', accessToken: accessToken! }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
      void qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const markOne = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/notifications/${id}/read`, { method: 'POST', accessToken: accessToken! }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
      void qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Notifications</SheetTitle>
          <SheetDescription>
            Realtime alerts across delivery, tickets, and approvals.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4 flex gap-2">
          <Button variant="ghost" size="sm" className="flex-1" onClick={() => markAll.mutate()}>
            Mark all read
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => setOpen(false)}
          >
            <Link href="/app/notifications">Open center</Link>
          </Button>
        </div>
        <div className="mt-4 space-y-2">
          {(notifications.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">You are all caught up.</p>
          ) : (
            (notifications.data ?? []).slice(0, 30).map((n) => (
              <button
                key={n.id}
                type="button"
                className={`w-full rounded-2xl border px-4 py-3 text-left transition hover:border-primary/30 hover:bg-primary/5 ${
                  n.readAt ? 'border-border/50 opacity-70' : 'border-border/70 bg-card'
                }`}
                onClick={() => {
                  if (!n.readAt) markOne.mutate(n.id);
                  if (n.linkUrl) window.location.href = n.linkUrl;
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{n.title}</p>
                  {!n.readAt ? <Badge className="shrink-0">New</Badge> : null}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {n.body ?? new Date(n.createdAt).toLocaleString()}
                </p>
              </button>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
