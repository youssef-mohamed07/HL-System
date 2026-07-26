'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Switch,
} from '@hl/ui';
import { Package, Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { PlatformPlan } from '@/lib/platform-types';
import { Panel, StatCard } from '@/components/stat-card';

const schema = z.object({
  code: z
    .string()
    .min(2)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase-hyphen code'),
  name: z.string().min(2),
  description: z.string().optional(),
  maxUsers: z.coerce.number().min(1),
  maxStorageGb: z.coerce.number().min(1),
});

type FormValues = z.infer<typeof schema>;

export default function PlansPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const plans = useQuery({
    queryKey: ['platform-plans', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<PlatformPlan[]>('/platform/plans', { accessToken: accessToken! }),
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: '',
      name: '',
      description: '',
      maxUsers: 25,
      maxStorageGb: 50,
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiFetch('/platform/plans', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify(values),
      }),
    onSuccess: async () => {
      setOpen(false);
      form.reset();
      await qc.invalidateQueries({ queryKey: ['platform-plans'] });
      await qc.invalidateQueries({ queryKey: ['platform-overview'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string;
      name?: string;
      maxUsers?: number;
      maxStorageGb?: number;
      isActive?: boolean;
      description?: string;
    }) =>
      apiFetch(`/platform/plans/${id}`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify(body),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['platform-plans'] });
      await qc.invalidateQueries({ queryKey: ['platform-overview'] });
    },
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Platform
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Plans</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Catalog limits and availability for every agency subscription.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          New plan
        </Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Plans" value={plans.data?.length ?? '…'} icon={Package} />
        <StatCard label="Active" value={(plans.data ?? []).filter((p) => p.isActive).length} />
        <StatCard
          label="Assigned companies"
          value={(plans.data ?? []).reduce((sum, p) => sum + (p._count?.tenants ?? 0), 0)}
        />
      </div>

      <Panel title="Plan catalog">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(plans.data ?? []).map((plan) => (
            <div key={plan.id} className="rounded-2xl border border-border/60 bg-slate-50/70 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-semibold">{plan.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{plan.code}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={plan.isActive ? 'success' : 'secondary'}>
                    {plan.isActive ? 'Active' : 'Off'}
                  </Badge>
                  <Switch
                    checked={plan.isActive}
                    disabled={updateMutation.isPending}
                    onCheckedChange={(checked) =>
                      updateMutation.mutate({ id: plan.id, isActive: checked })
                    }
                  />
                </div>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {plan.description || 'No description'}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Max users</Label>
                  <Input
                    type="number"
                    defaultValue={plan.maxUsers}
                    onBlur={(e) => {
                      const value = Number(e.target.value);
                      if (value && value !== plan.maxUsers) {
                        updateMutation.mutate({ id: plan.id, maxUsers: value });
                      }
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Storage GB</Label>
                  <Input
                    type="number"
                    defaultValue={plan.maxStorageGb}
                    onBlur={(e) => {
                      const value = Number(e.target.value);
                      if (value && value !== plan.maxStorageGb) {
                        updateMutation.mutate({ id: plan.id, maxStorageGb: value });
                      }
                    }}
                  />
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {plan._count?.tenants ?? 0} companies · {plan._count?.subscriptions ?? 0}{' '}
                subscriptions
              </p>
            </div>
          ))}
        </div>
      </Panel>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create plan</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
          >
            <div className="space-y-2">
              <Label>Code</Label>
              <Input placeholder="pro" {...form.register('code')} />
            </div>
            <div className="space-y-2">
              <Label>Name</Label>
              <Input placeholder="Pro" {...form.register('name')} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input {...form.register('description')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Max users</Label>
                <Input type="number" {...form.register('maxUsers')} />
              </div>
              <div className="space-y-2">
                <Label>Storage GB</Label>
                <Input type="number" {...form.register('maxStorageGb')} />
              </div>
            </div>
            {createMutation.isError ? (
              <p className="text-sm text-red-600">{(createMutation.error as Error).message}</p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
