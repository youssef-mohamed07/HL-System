'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Input, NativeSelect, Textarea } from '@hl/ui';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';

export default function InboxPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('message:write'));
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [clientId, setClientId] = useState('');

  const conversations = useQuery({
    queryKey: ['conversations', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<any[]>('/messaging/conversations', { accessToken: accessToken! }),
  });

  const messages = useQuery({
    queryKey: ['messages', selectedId, accessToken],
    enabled: Boolean(accessToken && selectedId),
    queryFn: () =>
      apiFetch<any[]>(`/messaging/conversations/${selectedId}/messages`, {
        accessToken: accessToken!,
      }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-mini', accessToken],
    enabled: Boolean(accessToken) && canWrite,
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string }> }>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const create = useMutation({
    mutationFn: () =>
      apiFetch('/messaging/conversations', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ clientId, subject: 'Account manager thread' }),
      }),
    onSuccess: (c: any) => {
      setSelectedId(c.id);
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  const send = useMutation({
    mutationFn: () =>
      apiFetch(`/messaging/conversations/${selectedId}/messages`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ body }),
      }),
    onSuccess: () => {
      setBody('');
      qc.invalidateQueries({ queryKey: ['messages', selectedId] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Inbox" description="Client ↔ account manager message threads." />
      {canWrite ? (
        <div className="flex gap-3">
          <NativeSelect value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">New conversation for…</option>
            {(clients.data?.items ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          <Button disabled={!clientId || create.isPending} onClick={() => create.mutate()}>
            Start thread
          </Button>
        </div>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="space-y-2">
          {(conversations.data ?? []).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`w-full rounded-xl border px-3 py-2 text-left ${
                selectedId === c.id ? 'border-primary bg-primary/5' : 'border-border'
              }`}
            >
              <p className="font-medium">{c.client?.name ?? 'Client'}</p>
              <p className="text-xs text-muted-foreground">{c.subject}</p>
            </button>
          ))}
        </div>
        <div className="rounded-xl border border-border/70 p-4">
          <div className="mb-4 max-h-[420px] space-y-3 overflow-y-auto">
            {(messages.data ?? []).map((m) => (
              <div key={m.id} className="rounded-lg bg-muted/40 px-3 py-2">
                <p className="text-xs text-muted-foreground">
                  {m.sender?.firstName} {m.sender?.lastName}
                </p>
                <p className="text-sm">{m.body}</p>
              </div>
            ))}
            {!selectedId ? (
              <p className="text-sm text-muted-foreground">Select a conversation.</p>
            ) : null}
          </div>
          {selectedId && canWrite ? (
            <div className="flex gap-2">
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a message…"
              />
              <Button disabled={!body || send.isPending} onClick={() => send.mutate()}>
                Send
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
