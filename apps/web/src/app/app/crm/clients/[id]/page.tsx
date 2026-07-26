'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  Skeleton,
  Textarea,
} from '@hl/ui';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';

const TABS = [
  'Overview',
  'Contacts',
  'Timeline',
  'Meetings',
  'Notes',
  'Files',
  'Contracts',
] as const;
type Tab = (typeof TABS)[number];

export default function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('Overview');

  const client = useQuery({
    queryKey: ['crm-client', id, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{
        id: string;
        name: string;
        companyName?: string | null;
        email?: string | null;
        phone?: string | null;
        mobile?: string | null;
        website?: string | null;
        industry?: string | null;
        country?: string | null;
        city?: string | null;
        timezone: string;
        status: string;
        priority: string;
        source?: string | null;
        taxNumber?: string | null;
        commercialRegistration?: string | null;
        address?: string | null;
        notes?: string | null;
        accountManager?: { firstName?: string; lastName?: string; email?: string } | null;
        businessUnit?: { name: string } | null;
        contacts: Array<Record<string, unknown>>;
        _count?: Record<string, number>;
      }>(`/crm/clients/${id}`, { accessToken: accessToken! }),
  });

  const activities = useQuery({
    queryKey: ['crm-activities', id, accessToken],
    enabled: Boolean(accessToken) && (tab === 'Timeline' || tab === 'Overview'),
    queryFn: () =>
      apiFetch<
        Paginated<{ id: string; type: string; title: string; body?: string; occurredAt: string }>
      >(`/crm/activities?clientId=${id}&limit=30&sortBy=occurredAt`, { accessToken: accessToken! }),
  });

  const meetings = useQuery({
    queryKey: ['crm-meetings', id, accessToken],
    enabled: Boolean(accessToken) && tab === 'Meetings',
    queryFn: () =>
      apiFetch<Paginated<Record<string, unknown>>>(`/crm/meetings?clientId=${id}&limit=50`, {
        accessToken: accessToken!,
      }),
  });

  const notes = useQuery({
    queryKey: ['crm-notes', id, accessToken],
    enabled: Boolean(accessToken) && tab === 'Notes',
    queryFn: () =>
      apiFetch<Paginated<Record<string, unknown>>>(`/crm/notes?clientId=${id}&limit=50`, {
        accessToken: accessToken!,
      }),
  });

  const folders = useQuery({
    queryKey: ['crm-folders', id, accessToken],
    enabled: Boolean(accessToken) && tab === 'Files',
    queryFn: () =>
      apiFetch<Array<{ id: string; name: string; key: string }>>(`/crm/files/folders/${id}`, {
        accessToken: accessToken!,
      }),
  });

  const files = useQuery({
    queryKey: ['crm-files', id, accessToken],
    enabled: Boolean(accessToken) && tab === 'Files',
    queryFn: () =>
      apiFetch<Paginated<Record<string, unknown>>>(`/crm/files?clientId=${id}&limit=50`, {
        accessToken: accessToken!,
      }),
  });

  const contracts = useQuery({
    queryKey: ['crm-contracts', id, accessToken],
    enabled: Boolean(accessToken) && tab === 'Contracts',
    queryFn: () =>
      apiFetch<Paginated<Record<string, unknown>>>(`/crm/contracts?clientId=${id}&limit=50`, {
        accessToken: accessToken!,
      }),
  });

  const [contactOpen, setContactOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [contractOpen, setContractOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const [contactForm, setContactForm] = useState({
    firstName: '',
    lastName: '',
    jobTitle: '',
    email: '',
    phone: '',
    whatsapp: '',
    isPrimary: false,
  });
  const [noteBody, setNoteBody] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [notePinned, setNotePinned] = useState(false);
  const [meetingForm, setMeetingForm] = useState({
    title: '',
    startsAt: '',
    durationMin: '30',
    notes: '',
  });
  const [activityForm, setActivityForm] = useState({
    type: 'CALL',
    title: '',
    body: '',
  });
  const [contractForm, setContractForm] = useState({
    contractNumber: '',
    title: '',
    status: 'DRAFT',
    startDate: '',
    endDate: '',
    renewalDate: '',
  });
  const [fileForm, setFileForm] = useState({
    fileName: '',
    mimeType: 'application/pdf',
    objectKey: '',
    folderId: '',
    sizeBytes: '0',
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['crm-client', id] });
    void qc.invalidateQueries({ queryKey: ['crm-activities', id] });
    void qc.invalidateQueries({ queryKey: ['crm-meetings', id] });
    void qc.invalidateQueries({ queryKey: ['crm-notes', id] });
    void qc.invalidateQueries({ queryKey: ['crm-files', id] });
    void qc.invalidateQueries({ queryKey: ['crm-contracts', id] });
  };

  const createContact = useMutation({
    mutationFn: () =>
      apiFetch('/crm/contacts', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ ...contactForm, clientId: id }),
      }),
    onSuccess: () => {
      setContactOpen(false);
      invalidate();
    },
  });

  const createNote = useMutation({
    mutationFn: () =>
      apiFetch('/crm/notes', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          clientId: id,
          title: noteTitle || undefined,
          body: noteBody,
          isPinned: notePinned,
        }),
      }),
    onSuccess: () => {
      setNoteOpen(false);
      setNoteBody('');
      setNoteTitle('');
      invalidate();
    },
  });

  const createMeeting = useMutation({
    mutationFn: () =>
      apiFetch('/crm/meetings', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          clientId: id,
          title: meetingForm.title,
          startsAt: new Date(meetingForm.startsAt).toISOString(),
          durationMin: Number(meetingForm.durationMin) || 30,
          notes: meetingForm.notes || undefined,
        }),
      }),
    onSuccess: () => {
      setMeetingOpen(false);
      invalidate();
    },
  });

  const createActivity = useMutation({
    mutationFn: () =>
      apiFetch('/crm/activities', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ ...activityForm, clientId: id }),
      }),
    onSuccess: () => {
      setActivityOpen(false);
      invalidate();
    },
  });

  const createContract = useMutation({
    mutationFn: () =>
      apiFetch('/crm/contracts', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          clientId: id,
          contractNumber: contractForm.contractNumber,
          title: contractForm.title || undefined,
          status: contractForm.status,
          startDate: contractForm.startDate || undefined,
          endDate: contractForm.endDate || undefined,
          renewalDate: contractForm.renewalDate || undefined,
        }),
      }),
    onSuccess: () => {
      setContractOpen(false);
      invalidate();
    },
  });

  const createFile = useMutation({
    mutationFn: () =>
      apiFetch('/crm/files', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          clientId: id,
          fileName: fileForm.fileName,
          mimeType: fileForm.mimeType,
          objectKey: fileForm.objectKey || `crm/${id}/${fileForm.fileName}`,
          folderId: fileForm.folderId || undefined,
          sizeBytes: Number(fileForm.sizeBytes) || 0,
        }),
      }),
    onSuccess: () => {
      setFileOpen(false);
      invalidate();
    },
  });

  if (client.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!client.data) {
    return <p className="text-muted-foreground">Client not found.</p>;
  }

  const c = client.data;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/app/clients" className="text-sm text-primary hover:underline">
          ← Clients
        </Link>
        <header className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
              {c.name}
            </h1>
            <p className="mt-1 text-muted-foreground">{c.companyName || c.email || 'No company'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="secondary">{c.status.replaceAll('_', ' ')}</Badge>
              <Badge variant="outline">{c.priority}</Badge>
              {c.source ? <Badge variant="outline">{c.source}</Badge> : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setActivityOpen(true)}>
              Log activity
            </Button>
            <Button variant="secondary" onClick={() => setNoteOpen(true)}>
              Add note
            </Button>
            <Button onClick={() => setMeetingOpen(true)}>Schedule meeting</Button>
          </div>
        </header>
      </div>

      <nav className="inline-flex flex-wrap gap-1 rounded-2xl bg-muted p-1">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-xl px-3.5 py-2 text-sm transition ${
              tab === t
                ? 'bg-background font-medium text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t}
          </button>
        ))}
      </nav>

      {tab === 'Overview' && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section className="rounded-[20px] border border-border/70 bg-card/80 p-5">
            <h2 className="text-xl text-foreground">Profile</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {[
                ['Email', c.email],
                ['Phone', c.phone],
                ['Mobile', c.mobile],
                ['Website', c.website],
                ['Industry', c.industry],
                ['Country', c.country],
                ['City', c.city],
                ['Timezone', c.timezone],
                ['Tax number', c.taxNumber],
                ['Commercial reg.', c.commercialRegistration],
                [
                  'Account manager',
                  c.accountManager
                    ? `${c.accountManager.firstName ?? ''} ${c.accountManager.lastName ?? ''}`.trim()
                    : null,
                ],
                ['Business unit', c.businessUnit?.name],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 text-foreground">{value || '—'}</dd>
                </div>
              ))}
            </dl>
            {c.address && (
              <p className="mt-4 text-sm text-muted-foreground">
                <span className="text-xs uppercase tracking-wide text-muted-foreground">
                  Address
                </span>
                <br />
                {c.address}
              </p>
            )}
            {c.notes && (
              <p className="mt-4 whitespace-pre-wrap text-sm text-muted-foreground">{c.notes}</p>
            )}
          </section>
          <section className="rounded-[20px] border border-border/70 bg-card/80 p-5">
            <h2 className="text-xl text-foreground">Timeline</h2>
            <ul className="mt-4 space-y-3">
              {(activities.data?.items ?? []).slice(0, 8).map((a) => (
                <li key={a.id} className="border-b border-border/60 pb-3 last:border-0">
                  <div className="flex items-center gap-2">
                    <Badge>{a.type}</Badge>
                    <span className="text-sm font-medium">{a.title}</span>
                  </div>
                  <time className="text-xs text-muted-foreground">
                    {new Date(a.occurredAt).toLocaleString()}
                  </time>
                </li>
              ))}
              {(activities.data?.items.length ?? 0) === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">No activities yet</p>
              )}
            </ul>
          </section>
        </div>
      )}

      {tab === 'Contacts' && (
        <section className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setContactOpen(true)}>Add contact</Button>
          </div>
          <div className="overflow-x-auto rounded-[20px] border border-border/70 bg-card/80">
            <table className="min-w-full text-sm">
              <thead className="border-b text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">Title</th>
                  <th className="px-4 py-3 text-left">Email</th>
                  <th className="px-4 py-3 text-left">Phone</th>
                  <th className="px-4 py-3 text-left">Primary</th>
                </tr>
              </thead>
              <tbody>
                {(c.contacts ?? []).map((contact) => (
                  <tr key={String(contact.id)} className="border-t border-border/40">
                    <td className="px-4 py-3 font-medium">
                      {String(contact.firstName)} {String(contact.lastName)}
                    </td>
                    <td className="px-4 py-3">{String(contact.jobTitle ?? '—')}</td>
                    <td className="px-4 py-3">{String(contact.email ?? '—')}</td>
                    <td className="px-4 py-3">{String(contact.phone ?? '—')}</td>
                    <td className="px-4 py-3">{contact.isPrimary ? 'Yes' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(c.contacts?.length ?? 0) === 0 && (
              <p className="py-12 text-center text-sm text-muted-foreground">No contacts yet</p>
            )}
          </div>
        </section>
      )}

      {tab === 'Timeline' && (
        <section className="rounded-[20px] border border-border/70 bg-card/80 p-5">
          <div className="mb-4 flex justify-end">
            <Button onClick={() => setActivityOpen(true)}>Log activity</Button>
          </div>
          <ul className="space-y-4">
            {(activities.data?.items ?? []).map((a) => (
              <li key={a.id} className="relative border-l-2 border-primary/20 pl-4">
                <Badge>{a.type}</Badge>
                <p className="mt-1 font-medium text-foreground">{a.title}</p>
                {a.body && <p className="mt-1 text-sm text-muted-foreground">{a.body}</p>}
                <time className="text-xs text-muted-foreground">
                  {new Date(a.occurredAt).toLocaleString()}
                </time>
              </li>
            ))}
            {(activities.data?.items.length ?? 0) === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">Timeline is empty</p>
            )}
          </ul>
        </section>
      )}

      {tab === 'Meetings' && (
        <section className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setMeetingOpen(true)}>Schedule meeting</Button>
          </div>
          <ul className="space-y-3">
            {(meetings.data?.items ?? []).map((m) => (
              <li
                key={String(m.id)}
                className="rounded-[20px] border border-border/70 bg-card/80 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-foreground">{String(m.title)}</p>
                  <Badge>{String(m.outcome)}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {new Date(String(m.startsAt)).toLocaleString()} · {String(m.durationMin)} min
                </p>
                {m.notes ? (
                  <p className="mt-2 text-sm text-muted-foreground">{String(m.notes)}</p>
                ) : null}
              </li>
            ))}
            {(meetings.data?.items.length ?? 0) === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No meetings scheduled
              </p>
            )}
          </ul>
        </section>
      )}

      {tab === 'Notes' && (
        <section className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setNoteOpen(true)}>Add note</Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {(notes.data?.items ?? []).map((n) => (
              <article
                key={String(n.id)}
                className="rounded-[20px] border border-border/70 bg-card/80 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-medium text-foreground">
                    {String(n.title || 'Untitled note')}
                  </h3>
                  {n.isPinned ? <Badge>Pinned</Badge> : null}
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                  {String(n.body)}
                </p>
              </article>
            ))}
          </div>
          {(notes.data?.items.length ?? 0) === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">No notes yet</p>
          )}
        </section>
      )}

      {tab === 'Files' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {(folders.data ?? []).map((f) => (
                <Badge key={f.id}>{f.name}</Badge>
              ))}
            </div>
            <Button onClick={() => setFileOpen(true)}>Register file</Button>
          </div>
          <div className="overflow-x-auto rounded-[20px] border border-border/70 bg-card/80">
            <table className="min-w-full text-sm">
              <thead className="border-b text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">File</th>
                  <th className="px-4 py-3 text-left">Folder</th>
                  <th className="px-4 py-3 text-left">Version</th>
                  <th className="px-4 py-3 text-left">Size</th>
                </tr>
              </thead>
              <tbody>
                {(files.data?.items ?? []).map((f) => (
                  <tr key={String(f.id)} className="border-t border-border/40">
                    <td className="px-4 py-3">{String(f.fileName)}</td>
                    <td className="px-4 py-3">
                      {(f.folder as { name?: string } | null)?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3">v{String(f.version)}</td>
                    <td className="px-4 py-3">{String(f.sizeBytes)} B</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(files.data?.items.length ?? 0) === 0 && (
              <p className="py-12 text-center text-sm text-muted-foreground">No files registered</p>
            )}
          </div>
        </section>
      )}

      {tab === 'Contracts' && (
        <section className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setContractOpen(true)}>New contract</Button>
          </div>
          <ul className="space-y-3">
            {(contracts.data?.items ?? []).map((ct) => (
              <li
                key={String(ct.id)}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-border/70 bg-card/80 p-4"
              >
                <div>
                  <p className="font-medium text-foreground">{String(ct.contractNumber)}</p>
                  <p className="text-sm text-muted-foreground">
                    {String(ct.title || 'Untitled contract')}
                  </p>
                </div>
                <Badge>{String(ct.status)}</Badge>
              </li>
            ))}
            {(contracts.data?.items.length ?? 0) === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">No contracts yet</p>
            )}
          </ul>
        </section>
      )}

      <Dialog open={contactOpen} onOpenChange={setContactOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add contact</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {(['firstName', 'lastName', 'jobTitle', 'email', 'phone', 'whatsapp'] as const).map(
              (key) => (
                <div key={key} className="space-y-1">
                  <Label>{key}</Label>
                  <Input
                    value={contactForm[key] as string}
                    onChange={(e) => setContactForm((f) => ({ ...f, [key]: e.target.value }))}
                  />
                </div>
              ),
            )}
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={contactForm.isPrimary}
                onChange={(e) => setContactForm((f) => ({ ...f, isPrimary: e.target.checked }))}
              />
              Primary contact
            </label>
          </div>
          <DialogFooter>
            <Button onClick={() => createContact.mutate()} disabled={!contactForm.firstName}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add note</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Title"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
            />
            <Textarea
              placeholder="Rich text / markdown body…"
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              rows={6}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={notePinned}
                onChange={(e) => setNotePinned(e.target.checked)}
              />
              Pin note
            </label>
          </div>
          <DialogFooter>
            <Button onClick={() => createNote.mutate()} disabled={!noteBody}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={meetingOpen} onOpenChange={setMeetingOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule meeting</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Title"
              value={meetingForm.title}
              onChange={(e) => setMeetingForm((f) => ({ ...f, title: e.target.value }))}
            />
            <Input
              type="datetime-local"
              value={meetingForm.startsAt}
              onChange={(e) => setMeetingForm((f) => ({ ...f, startsAt: e.target.value }))}
            />
            <Input
              type="number"
              placeholder="Duration (min)"
              value={meetingForm.durationMin}
              onChange={(e) => setMeetingForm((f) => ({ ...f, durationMin: e.target.value }))}
            />
            <Textarea
              placeholder="Meeting notes"
              value={meetingForm.notes}
              onChange={(e) => setMeetingForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button
              onClick={() => createMeeting.mutate()}
              disabled={!meetingForm.title || !meetingForm.startsAt}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={activityOpen} onOpenChange={setActivityOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log activity</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <NativeSelect
              value={activityForm.type}
              onChange={(e) => setActivityForm((f) => ({ ...f, type: e.target.value }))}
            >
              {['CALL', 'EMAIL', 'MEETING', 'WHATSAPP', 'NOTE', 'OTHER'].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </NativeSelect>
            <Input
              placeholder="Title"
              value={activityForm.title}
              onChange={(e) => setActivityForm((f) => ({ ...f, title: e.target.value }))}
            />
            <Textarea
              placeholder="Details"
              value={activityForm.body}
              onChange={(e) => setActivityForm((f) => ({ ...f, body: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button onClick={() => createActivity.mutate()} disabled={!activityForm.title}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={contractOpen} onOpenChange={setContractOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New contract</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              placeholder="Contract number"
              value={contractForm.contractNumber}
              onChange={(e) => setContractForm((f) => ({ ...f, contractNumber: e.target.value }))}
            />
            <Input
              placeholder="Title"
              value={contractForm.title}
              onChange={(e) => setContractForm((f) => ({ ...f, title: e.target.value }))}
            />
            <NativeSelect
              value={contractForm.status}
              onChange={(e) => setContractForm((f) => ({ ...f, status: e.target.value }))}
            >
              {['DRAFT', 'SENT', 'SIGNED', 'ACTIVE', 'EXPIRED', 'CANCELLED'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </NativeSelect>
            <Input
              type="date"
              value={contractForm.startDate}
              onChange={(e) => setContractForm((f) => ({ ...f, startDate: e.target.value }))}
            />
            <Input
              type="date"
              value={contractForm.endDate}
              onChange={(e) => setContractForm((f) => ({ ...f, endDate: e.target.value }))}
            />
            <Input
              type="date"
              value={contractForm.renewalDate}
              onChange={(e) => setContractForm((f) => ({ ...f, renewalDate: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button onClick={() => createContract.mutate()} disabled={!contractForm.contractNumber}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={fileOpen} onOpenChange={setFileOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register file</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="File name"
              value={fileForm.fileName}
              onChange={(e) => setFileForm((f) => ({ ...f, fileName: e.target.value }))}
            />
            <NativeSelect
              value={fileForm.folderId}
              onChange={(e) => setFileForm((f) => ({ ...f, folderId: e.target.value }))}
            >
              <option value="">No folder</option>
              {(folders.data ?? []).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </NativeSelect>
            <Input
              placeholder="MIME type"
              value={fileForm.mimeType}
              onChange={(e) => setFileForm((f) => ({ ...f, mimeType: e.target.value }))}
            />
            <Input
              placeholder="Object key (storage)"
              value={fileForm.objectKey}
              onChange={(e) => setFileForm((f) => ({ ...f, objectKey: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button onClick={() => createFile.mutate()} disabled={!fileForm.fileName}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
