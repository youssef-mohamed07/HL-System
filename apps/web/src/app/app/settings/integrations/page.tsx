'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button } from '@hl/ui';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';

type Integration = {
  provider: string;
  status: string;
  connectedAt?: string | null;
  lastSyncAt?: string | null;
  lastError?: string | null;
};

export default function IntegrationsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('integration:write'));
  const qc = useQueryClient();

  const integrations = useQuery({
    queryKey: ['integrations', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Integration[]>('/integrations', { accessToken: accessToken! }),
  });

  const connect = useMutation({
    mutationFn: (provider: string) =>
      apiFetch(`/integrations/${provider}/connect`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ credentials: { stub: true } }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['integrations'] }),
  });

  const disconnect = useMutation({
    mutationFn: (provider: string) =>
      apiFetch(`/integrations/${provider}/disconnect`, {
        method: 'POST',
        accessToken: accessToken!,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['integrations'] }),
  });

  const sync = useMutation({
    mutationFn: (provider: string) =>
      apiFetch(`/integrations/${provider}/sync`, {
        method: 'POST',
        accessToken: accessToken!,
      }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="Calendar sync, social publish, Stripe, Slack/WhatsApp, and accounting adapters."
      />
      <div className="grid gap-3 md:grid-cols-2">
        {(integrations.data ?? []).map((i) => (
          <div key={i.provider} className="rounded-xl border border-border/70 p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">{i.provider.replaceAll('_', ' ')}</h3>
              <Badge variant={i.status === 'CONNECTED' ? 'default' : 'outline'}>{i.status}</Badge>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {i.lastSyncAt
                ? `Last sync ${new Date(i.lastSyncAt).toLocaleString()}`
                : 'Not synced yet'}
            </p>
            {canWrite ? (
              <div className="mt-4 flex gap-2">
                {i.status === 'CONNECTED' ? (
                  <>
                    <Button size="sm" variant="outline" onClick={() => sync.mutate(i.provider)}>
                      Sync
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => disconnect.mutate(i.provider)}>
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button size="sm" onClick={() => connect.mutate(i.provider)}>
                    Connect
                  </Button>
                )}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
