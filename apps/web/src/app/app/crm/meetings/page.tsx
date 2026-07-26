'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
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
  NativeSelect,
  Textarea,
  cn,
} from '@hl/ui';
import { ExternalLink, Plus, Users, Video } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { ResourceTable } from '@/components/os/data-table';

type UserLite = {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
};

type ContactLite = {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  isPrimary?: boolean;
};

type Meeting = {
  id: string;
  title: string;
  startsAt: string;
  durationMin: number;
  outcome: string;
  notes?: string | null;
  conferenceUrl?: string | null;
  conferenceProvider?: string | null;
  client?: { id: string; name: string } | null;
  project?: { id: string; name: string } | null;
  createdBy?: UserLite | null;
  attendees?: Array<{ user?: UserLite | null; contact?: ContactLite | null }>;
};

type ProjectLite = { id: string; name: string; clientId?: string };

type ConferenceProvider = 'ZOOM' | 'GOOGLE_MEET' | 'TEAMS' | 'NONE';

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function personName(u?: { firstName?: string; lastName?: string } | null) {
  if (!u) return null;
  const name = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
  return name || null;
}

function initials(u: { firstName?: string; lastName?: string }) {
  return `${u.firstName?.[0] ?? ''}${u.lastName?.[0] ?? ''}`.toUpperCase() || '?';
}

function toLocalInputValue(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function providerLabel(p?: string | null) {
  switch (p) {
    case 'ZOOM':
      return 'Zoom';
    case 'GOOGLE_MEET':
      return 'Google Meet';
    case 'TEAMS':
      return 'Teams';
    default:
      return null;
  }
}

function AttendeeAvatars({ meeting, max = 4 }: { meeting: Meeting; max?: number }) {
  const people = [
    ...(meeting.createdBy
      ? [
          {
            key: `u-${meeting.createdBy.id}`,
            label: personName(meeting.createdBy),
            lead: true,
            person: meeting.createdBy,
          },
        ]
      : []),
    ...(meeting.attendees ?? []).flatMap((a) => {
      if (a.user && a.user.id !== meeting.createdBy?.id) {
        return [{ key: `u-${a.user.id}`, label: personName(a.user), lead: false, person: a.user }];
      }
      if (a.contact) {
        return [
          {
            key: `c-${a.contact.id}`,
            label: personName(a.contact),
            lead: false,
            person: a.contact,
          },
        ];
      }
      return [];
    }),
  ];
  if (!people.length) return <span className="text-sm text-muted-foreground">—</span>;
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div
      className="flex -space-x-1.5"
      title={people
        .map((p) => p.label)
        .filter(Boolean)
        .join(', ')}
    >
      {shown.map((p) => (
        <span
          key={p.key}
          className={cn(
            'inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-background text-[11px] font-semibold',
            p.lead ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
          )}
        >
          {initials(p.person)}
        </span>
      ))}
      {extra > 0 ? (
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-muted text-[11px] font-semibold text-muted-foreground">
          +{extra}
        </span>
      ) : null}
    </div>
  );
}

const emptyForm = {
  title: '',
  clientId: '',
  projectId: '',
  startsAt: '',
  durationMin: '30',
  notes: '',
  attendeeIds: [] as string[],
  contactIds: [] as string[],
  conferenceProvider: 'GOOGLE_MEET' as ConferenceProvider,
};

export default function CrmMeetingsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('crm:write'));
  const currentUser = useAuthStore((s) => s.user);
  const qc = useQueryClient();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const upcoming = useQuery({
    queryKey: ['crm-meetings-upcoming', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<Meeting>>(
        '/crm/meetings?upcoming=true&limit=50&sortBy=startsAt&sortOrder=asc',
        { accessToken: accessToken! },
      ),
  });

  const all = useQuery({
    queryKey: ['crm-meetings-all', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<Paginated<Meeting>>('/crm/meetings?limit=50&sortBy=startsAt&sortOrder=desc', {
        accessToken: accessToken!,
      }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-options', accessToken],
    enabled: Boolean(accessToken) && open,
    queryFn: () =>
      apiFetch<Paginated<{ id: string; name: string }>>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const projects = useQuery({
    queryKey: ['meeting-projects', accessToken, form.clientId],
    enabled: Boolean(accessToken) && open && Boolean(form.clientId),
    queryFn: () =>
      apiFetch<Paginated<ProjectLite>>(`/projects?limit=100&clientId=${form.clientId}`, {
        accessToken: accessToken!,
      }),
  });

  const users = useQuery({
    queryKey: ['meeting-users', accessToken],
    enabled: Boolean(accessToken) && open,
    queryFn: () =>
      apiFetch<Paginated<UserLite>>('/users?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const contacts = useQuery({
    queryKey: ['meeting-contacts', accessToken, form.clientId],
    enabled: Boolean(accessToken) && open && Boolean(form.clientId),
    queryFn: () =>
      apiFetch<Paginated<ContactLite>>(`/crm/contacts?limit=100&clientId=${form.clientId}`, {
        accessToken: accessToken!,
      }),
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      ...emptyForm,
      startsAt: toLocalInputValue(new Date(Date.now() + 1000 * 60 * 60)),
      attendeeIds: currentUser?.id ? [currentUser.id] : [],
    });
  }, [open, currentUser?.id]);

  const onClientChange = (clientId: string) => {
    setForm((f) => ({ ...f, clientId, projectId: '', contactIds: [] }));
  };

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/crm/meetings', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          title: form.title.trim(),
          clientId: form.clientId,
          projectId: form.projectId || undefined,
          startsAt: new Date(form.startsAt).toISOString(),
          durationMin: Number(form.durationMin) || 30,
          notes: form.notes.trim() || undefined,
          attendeeIds: form.attendeeIds,
          contactIds: form.contactIds,
          conferenceProvider: form.conferenceProvider,
        }),
      }),
    onSuccess: () => {
      setOpen(false);
      setForm(emptyForm);
      qc.invalidateQueries({ queryKey: ['crm-meetings-upcoming'] });
      qc.invalidateQueries({ queryKey: ['crm-meetings-all'] });
    },
  });

  const toggleId = (field: 'attendeeIds' | 'contactIds', id: string) => {
    setForm((f) => ({
      ...f,
      [field]: f[field].includes(id) ? f[field].filter((x) => x !== id) : [...f[field], id],
    }));
  };

  const columns = useMemo<ColumnDef<Meeting, unknown>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Meeting',
        cell: ({ row }) => {
          const m = row.original;
          const meta = [m.client?.name, m.project?.name].filter(Boolean).join(' · ');
          return (
            <div className="max-w-md space-y-1 py-1">
              <p className="text-base font-medium leading-snug">{m.title}</p>
              {meta ? <p className="text-sm text-muted-foreground">{meta}</p> : null}
              {m.notes?.trim() ? (
                <p className="line-clamp-1 text-sm text-muted-foreground/90">{m.notes}</p>
              ) : (
                <p className="text-sm text-muted-foreground/70">No notes yet</p>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'startsAt',
        header: 'When',
        cell: ({ row }) => (
          <div className="whitespace-nowrap py-1">
            <p className="text-sm font-medium">{formatWhen(row.original.startsAt)}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{row.original.durationMin} min</p>
          </div>
        ),
      },
      {
        id: 'people',
        header: 'Invitees',
        cell: ({ row }) => (
          <div className="py-1">
            <AttendeeAvatars meeting={row.original} />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {(row.original.attendees ?? []).filter((a) => a.user).length} team ·{' '}
              {(row.original.attendees ?? []).filter((a) => a.contact).length} client
            </p>
          </div>
        ),
      },
      {
        id: 'link',
        header: 'Call',
        cell: ({ row }) => {
          const m = row.original;
          if (!m.conferenceUrl) {
            return <span className="text-sm text-muted-foreground">—</span>;
          }
          return (
            <a
              href={m.conferenceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {providerLabel(m.conferenceProvider) ?? 'Join'}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          );
        },
      },
      {
        accessorKey: 'outcome',
        header: 'Status',
        cell: ({ getValue }) => (
          <Badge variant="secondary" className="font-medium">
            {String(getValue())}
          </Badge>
        ),
      },
    ],
    [],
  );

  const canCreate =
    Boolean(form.title.trim() && form.clientId && form.startsAt) && !createMutation.isPending;

  const upcomingItems = (upcoming.data?.items ?? []).slice(0, 4);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Workspace"
        title="Meetings"
        description="Invite team + client, auto calendar entries, and Zoom / Meet / Teams links."
        actions={
          canWrite ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              New meeting
            </Button>
          ) : null
        }
      />

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Upcoming
          </h2>
          <p className="text-sm text-muted-foreground">
            {upcoming.data?.items.length ?? 0} scheduled
          </p>
        </div>

        {upcomingItems.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {upcomingItems.map((m) => (
              <article
                key={m.id}
                className="flex flex-col gap-4 rounded-[22px] border border-border/70 bg-card/80 p-5 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <span className="rounded-2xl bg-primary/10 p-2.5 text-primary">
                    <Video className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug">{m.title}</p>
                    <p className="mt-1.5 text-sm text-muted-foreground">{formatWhen(m.startsAt)}</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  {[
                    m.project?.name ?? m.client?.name,
                    `${m.durationMin} min`,
                    providerLabel(m.conferenceProvider),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-1">
                  <AttendeeAvatars meeting={m} max={3} />
                  {m.conferenceUrl ? (
                    <a
                      href={m.conferenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Join
                    </a>
                  ) : (
                    <Badge variant="secondary">{m.outcome}</Badge>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : !upcoming.isLoading ? (
          <div className="rounded-[22px] border border-dashed border-border/80 px-6 py-10 text-center">
            <p className="text-sm text-muted-foreground">No upcoming meetings</p>
            {canWrite ? (
              <Button className="mt-4" size="sm" variant="outline" onClick={() => setOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Schedule one
              </Button>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          All meetings
        </h2>
        <ResourceTable
          columns={columns}
          data={all.data?.items ?? []}
          loading={all.isLoading}
          searchKey="title"
          searchPlaceholder="Search meetings…"
          getRowId={(row) => row.id}
          enableSelection={false}
          emptyTitle="No meetings yet"
          emptyDescription="Create a meeting, invite team + client, and a calendar entry is created for each invitee."
          pageSize={8}
        />
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New meeting</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Weekly sync — Bright Studio"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Client</Label>
                <NativeSelect
                  value={form.clientId}
                  onChange={(e) => onClientChange(e.target.value)}
                >
                  <option value="">Select client</option>
                  {(clients.data?.items ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Project</Label>
                <NativeSelect
                  value={form.projectId}
                  onChange={(e) => setForm((f) => ({ ...f, projectId: e.target.value }))}
                  disabled={!form.clientId}
                >
                  <option value="">Optional</option>
                  {(projects.data?.items ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>When</Label>
                <Input
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Duration (min)</Label>
                <Input
                  type="number"
                  min={5}
                  step={5}
                  value={form.durationMin}
                  onChange={(e) => setForm((f) => ({ ...f, durationMin: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Video call</Label>
              <NativeSelect
                value={form.conferenceProvider}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    conferenceProvider: e.target.value as ConferenceProvider,
                  }))
                }
              >
                <option value="GOOGLE_MEET">Google Meet — auto link</option>
                <option value="ZOOM">Zoom — auto link</option>
                <option value="TEAMS">Microsoft Teams — auto link</option>
                <option value="NONE">No video link</option>
              </NativeSelect>
              <p className="text-xs text-muted-foreground">
                A join link is generated automatically for every invitee’s calendar entry.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Meeting notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Agenda and notes — saved on the client/project for later reference"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                Internal team
              </Label>
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-2xl border border-border/70 p-3">
                {(users.data?.items ?? []).map((u) => {
                  const checked = form.attendeeIds.includes(u.id);
                  const isLead = u.id === currentUser?.id;
                  return (
                    <label
                      key={u.id}
                      className={cn(
                        'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-muted/60',
                        checked && 'bg-muted/40',
                      )}
                    >
                      <input
                        type="checkbox"
                        className="accent-primary"
                        checked={checked}
                        onChange={() => toggleId('attendeeIds', u.id)}
                      />
                      <span className="flex-1 truncate">{personName(u)}</span>
                      {isLead ? (
                        <Badge variant="secondary" className="text-[10px]">
                          Lead
                        </Badge>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Client invitees</Label>
              {!form.clientId ? (
                <p className="text-sm text-muted-foreground">Select a client first.</p>
              ) : (
                <div className="max-h-36 space-y-1 overflow-y-auto rounded-2xl border border-border/70 p-3">
                  {(contacts.data?.items ?? []).map((c) => {
                    const checked = form.contactIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className={cn(
                          'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-muted/60',
                          checked && 'bg-muted/40',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="accent-primary"
                          checked={checked}
                          onChange={() => toggleId('contactIds', c.id)}
                        />
                        <span className="flex-1 truncate">
                          {personName(c)}
                          {c.email ? ` · ${c.email}` : ''}
                        </span>
                        {c.isPrimary ? (
                          <Badge variant="secondary" className="text-[10px]">
                            Primary
                          </Badge>
                        ) : null}
                      </label>
                    );
                  })}
                  {!contacts.isLoading && !(contacts.data?.items.length ?? 0) ? (
                    <p className="px-2 py-3 text-sm text-muted-foreground">
                      No contacts on this client yet.
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!canCreate} onClick={() => createMutation.mutate()}>
              {createMutation.isPending ? 'Creating…' : 'Create meeting'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
