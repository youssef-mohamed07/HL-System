'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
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
  Textarea,
  cn,
} from '@hl/ui';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Megaphone,
  Plus,
  Send,
  UserPlus,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { isClientRole, resolveExperienceRole } from '@/lib/agency-experience';
import { useAuthStore } from '@/stores/auth-store';
import type { Paginated } from '@/lib/types';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard } from '@/components/os/stats-card';

type UserLite = { id: string; firstName?: string; lastName?: string; email?: string };
type Tab = 'overview' | 'links' | 'assets' | 'social' | 'ads' | 'tasks';

type ProjectDetail = {
  id: string;
  name: string;
  description?: string | null;
  status: string;
  dueDate?: string | null;
  client?: { id: string; name: string };
  members: Array<{ id: string; role: string; craft: string; user: UserLite }>;
  links: Array<{ id: string; type: string; title: string; url: string; notes?: string | null }>;
  socialPosts: Array<{
    id: string;
    title: string;
    platform: string;
    status: string;
    caption?: string | null;
    copyText?: string | null;
    canvaUrl?: string | null;
    scheduledAt?: string | null;
    assignee?: UserLite | null;
  }>;
  ads: Array<{
    id: string;
    name: string;
    platform: string;
    status: string;
    budget: string | number;
    objective?: string | null;
    canvaUrl?: string | null;
    copyText?: string | null;
    startAt?: string | null;
    endAt?: string | null;
  }>;
  tasks: Array<{
    id: string;
    name: string;
    kind: string;
    status: string;
    priority: string;
    dueDate?: string | null;
    submissionNote?: string | null;
    assignee?: UserLite | null;
  }>;
  deliverables: Array<{
    id: string;
    name: string;
    kind: string;
    status: string;
    canvaUrl?: string | null;
    assetUrl?: string | null;
    copyText?: string | null;
    assignee?: UserLite | null;
  }>;
};

function personName(u?: UserLite | null) {
  if (!u) return 'Unassigned';
  const name = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
  return name || u.email || 'User';
}

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'links', label: 'Canva & links' },
  { id: 'assets', label: 'Design / Copy' },
  { id: 'social', label: 'Social posts' },
  { id: 'ads', label: 'Ads' },
  { id: 'tasks', label: 'Tasks' },
];

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canManage = useAuthStore((s) => s.can('project:write'));
  const client = isClientRole(resolveExperienceRole(user));
  const qc = useQueryClient();

  useEffect(() => {
    if (client && id) {
      router.replace(`/app/progress?project=${id}`);
    }
  }, [client, id, router]);

  const [tab, setTab] = useState<Tab>('overview');

  if (client) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
        Opening project progress…
      </div>
    );
  }
  const [memberOpen, setMemberOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [assetOpen, setAssetOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [adOpen, setAdOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [memberForm, setMemberForm] = useState({ userId: '', craft: 'DESIGN' });
  const [linkForm, setLinkForm] = useState({
    title: '',
    url: '',
    type: 'CANVA',
    notes: '',
  });
  const [assetForm, setAssetForm] = useState({
    name: '',
    kind: 'DESIGN',
    assigneeId: '',
    canvaUrl: '',
    copyText: '',
  });
  const [postForm, setPostForm] = useState({
    title: '',
    platform: 'INSTAGRAM',
    caption: '',
    copyText: '',
    canvaUrl: '',
    scheduledAt: '',
    assigneeId: '',
  });
  const [adForm, setAdForm] = useState({
    name: '',
    platform: 'INSTAGRAM',
    objective: 'Traffic',
    budget: '500',
    canvaUrl: '',
    copyText: '',
    startAt: '',
    endAt: '',
  });
  const [taskForm, setTaskForm] = useState({
    name: '',
    kind: 'DESIGN',
    assigneeId: '',
    priority: 'MEDIUM',
    dueDate: '',
  });

  const project = useQuery({
    queryKey: ['project', id, accessToken],
    enabled: Boolean(accessToken && id),
    queryFn: () => apiFetch<ProjectDetail>(`/projects/${id}`, { accessToken: accessToken! }),
  });

  const users = useQuery({
    queryKey: ['project-users', accessToken],
    enabled: Boolean(accessToken) && memberOpen,
    queryFn: () => apiFetch<Paginated<UserLite>>('/users?limit=100', { accessToken: accessToken! }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['project', id] });
    qc.invalidateQueries({ queryKey: ['projects'] });
    qc.invalidateQueries({ queryKey: ['tasks'] });
    qc.invalidateQueries({ queryKey: ['deliverables'] });
  };

  const addMember = useMutation({
    mutationFn: () =>
      apiFetch(`/projects/${id}/members`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          userId: memberForm.userId,
          role: 'MEMBER',
          craft: memberForm.craft,
        }),
      }),
    onSuccess: () => {
      setMemberOpen(false);
      setMemberForm({ userId: '', craft: 'DESIGN' });
      invalidate();
    },
  });

  const createLink = useMutation({
    mutationFn: () =>
      apiFetch('/project-links', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ projectId: id, ...linkForm, notes: linkForm.notes || undefined }),
      }),
    onSuccess: () => {
      setLinkOpen(false);
      setLinkForm({ title: '', url: '', type: 'CANVA', notes: '' });
      invalidate();
    },
  });

  const createAsset = useMutation({
    mutationFn: () =>
      apiFetch('/deliverables', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          projectId: id,
          name: assetForm.name,
          kind: assetForm.kind,
          assigneeId: assetForm.assigneeId || undefined,
          canvaUrl: assetForm.canvaUrl || undefined,
          copyText: assetForm.copyText || undefined,
        }),
      }),
    onSuccess: () => {
      setAssetOpen(false);
      setAssetForm({ name: '', kind: 'DESIGN', assigneeId: '', canvaUrl: '', copyText: '' });
      invalidate();
    },
  });

  const createPost = useMutation({
    mutationFn: () =>
      apiFetch('/social-posts', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          projectId: id,
          title: postForm.title,
          platform: postForm.platform,
          caption: postForm.caption || undefined,
          copyText: postForm.copyText || undefined,
          canvaUrl: postForm.canvaUrl || undefined,
          scheduledAt: postForm.scheduledAt
            ? new Date(postForm.scheduledAt).toISOString()
            : undefined,
          assigneeId: postForm.assigneeId || undefined,
          status: postForm.scheduledAt ? 'SCHEDULED' : 'DRAFT',
        }),
      }),
    onSuccess: () => {
      setPostOpen(false);
      setPostForm({
        title: '',
        platform: 'INSTAGRAM',
        caption: '',
        copyText: '',
        canvaUrl: '',
        scheduledAt: '',
        assigneeId: '',
      });
      invalidate();
    },
  });

  const createAd = useMutation({
    mutationFn: () =>
      apiFetch('/project-ads', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          projectId: id,
          name: adForm.name,
          platform: adForm.platform,
          objective: adForm.objective || undefined,
          budget: Number(adForm.budget) || 0,
          canvaUrl: adForm.canvaUrl || undefined,
          copyText: adForm.copyText || undefined,
          startAt: adForm.startAt ? new Date(adForm.startAt).toISOString() : undefined,
          endAt: adForm.endAt ? new Date(adForm.endAt).toISOString() : undefined,
          status: 'SCHEDULED',
        }),
      }),
    onSuccess: () => {
      setAdOpen(false);
      setAdForm({
        name: '',
        platform: 'INSTAGRAM',
        objective: 'Traffic',
        budget: '500',
        canvaUrl: '',
        copyText: '',
        startAt: '',
        endAt: '',
      });
      invalidate();
    },
  });

  const createTask = useMutation({
    mutationFn: () =>
      apiFetch('/tasks', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({
          projectId: id,
          name: taskForm.name,
          kind: taskForm.kind,
          assigneeId: taskForm.assigneeId || undefined,
          priority: taskForm.priority,
          dueDate: taskForm.dueDate || undefined,
        }),
      }),
    onSuccess: () => {
      setTaskOpen(false);
      setTaskForm({ name: '', kind: 'DESIGN', assigneeId: '', priority: 'MEDIUM', dueDate: '' });
      invalidate();
    },
  });

  const submitTask = useMutation({
    mutationFn: (taskId: string) =>
      apiFetch(`/tasks/${taskId}/submit`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ submissionNote: 'Delivered for review' }),
      }),
    onSuccess: invalidate,
  });

  const completeTask = useMutation({
    mutationFn: (taskId: string) =>
      apiFetch(`/tasks/${taskId}/complete`, { method: 'POST', accessToken: accessToken! }),
    onSuccess: invalidate,
  });

  const submitDeliverable = useMutation({
    mutationFn: (deliverableId: string) =>
      apiFetch(`/deliverables/${deliverableId}/submit`, {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify({ submissionNote: 'Ready for review' }),
      }),
    onSuccess: invalidate,
  });

  const p = project.data;
  const members = p?.members ?? [];
  const upcomingPosts = useMemo(
    () =>
      [...(p?.socialPosts ?? [])].sort((a, b) => {
        const av = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
        const bv = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
        return av - bv;
      }),
    [p?.socialPosts],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Delivery"
        title={p?.name ?? 'Project'}
        description={
          p
            ? `${p.client?.name ?? 'Client'} · ${p.status.replaceAll('_', ' ')}${
                p.dueDate ? ` · due ${new Date(p.dueDate).toLocaleDateString()}` : ''
              }`
            : 'Loading…'
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/app/projects">
                <ArrowLeft className="h-4 w-4" />
                Back
              </Link>
            </Button>
            {canManage ? (
              <>
                <Button variant="outline" onClick={() => setMemberOpen(true)}>
                  <UserPlus className="h-4 w-4" />
                  Add craft
                </Button>
                <Button onClick={() => setTaskOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Assign task
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap gap-2 rounded-2xl border border-border/70 bg-card/70 p-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'rounded-xl px-3 py-2 text-sm font-medium transition',
              tab === t.id
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="grid gap-4 xl:grid-cols-3">
          <MetricCard title="Crew" action={<Badge variant="secondary">{members.length}</Badge>}>
            <ul className="space-y-2">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between rounded-2xl border border-border/60 bg-muted/20 px-3 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium">{personName(m.user)}</p>
                    <p className="text-xs text-muted-foreground">{m.craft}</p>
                  </div>
                  <Badge variant="outline">{m.role}</Badge>
                </li>
              ))}
            </ul>
          </MetricCard>
          <MetricCard title="Pulse" className="xl:col-span-2">
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-border/60 bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Canva links</p>
                <p className="mt-1 text-2xl font-semibold">{p?.links?.length ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Assets</p>
                <p className="mt-1 text-2xl font-semibold">{p?.deliverables?.length ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Posts</p>
                <p className="mt-1 text-2xl font-semibold">{p?.socialPosts?.length ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Ads</p>
                <p className="mt-1 text-2xl font-semibold">{p?.ads?.length ?? 0}</p>
              </div>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {p?.description ||
                'Manage design files, copy, social schedule, and paid ads in one project.'}
            </p>
          </MetricCard>
        </div>
      ) : null}

      {tab === 'links' ? (
        <MetricCard
          title="Working links"
          action={
            canManage ? (
              <Button size="sm" onClick={() => setLinkOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Canva / link
              </Button>
            ) : undefined
          }
        >
          <div className="grid gap-2 md:grid-cols-2">
            {(p?.links ?? []).map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="rounded-2xl border border-border/60 bg-muted/15 px-3 py-3 transition hover:border-primary/40 hover:bg-primary/5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{link.title}</p>
                    <p className="text-xs text-muted-foreground">{link.type}</p>
                  </div>
                  <ExternalLink className="h-4 w-4 text-primary" />
                </div>
                {link.notes ? (
                  <p className="mt-2 text-xs text-muted-foreground">{link.notes}</p>
                ) : null}
              </a>
            ))}
            {!p?.links?.length ? (
              <p className="col-span-full py-8 text-center text-sm text-muted-foreground">
                Add Canva boards, Figma files, or Drive folders for this project.
              </p>
            ) : null}
          </div>
        </MetricCard>
      ) : null}

      {tab === 'assets' ? (
        <MetricCard
          title="Designs, images & copy"
          action={
            canManage ? (
              <Button size="sm" onClick={() => setAssetOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                New asset
              </Button>
            ) : undefined
          }
        >
          <div className="grid gap-2 md:grid-cols-2">
            {(p?.deliverables ?? []).map((d) => (
              <div key={d.id} className="rounded-2xl border border-border/60 bg-muted/15 px-3 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{d.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {d.kind} · {personName(d.assignee)}
                    </p>
                  </div>
                  <Badge variant="secondary">{d.status.replaceAll('_', ' ')}</Badge>
                </div>
                {d.copyText ? (
                  <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">{d.copyText}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {d.canvaUrl ? (
                    <Button asChild size="sm" variant="outline">
                      <a href={d.canvaUrl} target="_blank" rel="noreferrer">
                        Open Canva
                      </a>
                    </Button>
                  ) : null}
                  {d.status !== 'SUBMITTED' && d.status !== 'APPROVED' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => submitDeliverable.mutate(d.id)}
                    >
                      <Send className="h-3.5 w-3.5" />
                      Submit
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </MetricCard>
      ) : null}

      {tab === 'social' ? (
        <MetricCard
          title="Social calendar"
          action={
            canManage ? (
              <Button size="sm" onClick={() => setPostOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Schedule post
              </Button>
            ) : undefined
          }
        >
          <div className="space-y-2">
            {upcomingPosts.map((post) => (
              <div
                key={post.id}
                className="rounded-2xl border border-border/60 bg-muted/15 px-3 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{post.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {post.platform}
                      {post.scheduledAt
                        ? ` · ${new Date(post.scheduledAt).toLocaleString()}`
                        : ' · not scheduled'}
                      {` · ${personName(post.assignee)}`}
                    </p>
                  </div>
                  <Badge variant="secondary">{post.status}</Badge>
                </div>
                {post.caption || post.copyText ? (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                    {post.caption || post.copyText}
                  </p>
                ) : null}
                {post.canvaUrl ? (
                  <Button asChild size="sm" variant="outline" className="mt-3">
                    <a href={post.canvaUrl} target="_blank" rel="noreferrer">
                      Creative in Canva
                    </a>
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        </MetricCard>
      ) : null}

      {tab === 'ads' ? (
        <MetricCard
          title="Paid ads"
          action={
            canManage ? (
              <Button size="sm" onClick={() => setAdOpen(true)}>
                <Megaphone className="h-3.5 w-3.5" />
                New ad
              </Button>
            ) : undefined
          }
        >
          <div className="grid gap-2 md:grid-cols-2">
            {(p?.ads ?? []).map((ad) => (
              <div
                key={ad.id}
                className="rounded-2xl border border-border/60 bg-muted/15 px-3 py-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{ad.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {ad.platform} · {ad.objective || '—'} · ${Number(ad.budget).toLocaleString()}
                    </p>
                  </div>
                  <Badge variant="secondary">{ad.status}</Badge>
                </div>
                {ad.copyText ? (
                  <p className="mt-2 text-xs text-muted-foreground">{ad.copyText}</p>
                ) : null}
                {ad.canvaUrl ? (
                  <Button asChild size="sm" variant="outline" className="mt-3">
                    <a href={ad.canvaUrl} target="_blank" rel="noreferrer">
                      Creative
                    </a>
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        </MetricCard>
      ) : null}

      {tab === 'tasks' ? (
        <MetricCard
          title="Assigned work"
          action={
            canManage ? (
              <Button size="sm" onClick={() => setTaskOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Task
              </Button>
            ) : undefined
          }
        >
          <div className="space-y-2">
            {(p?.tasks ?? []).map((task) => (
              <div
                key={task.id}
                className="rounded-2xl border border-border/60 bg-muted/15 px-3 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{task.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {task.kind} · {personName(task.assignee)}
                      {task.dueDate ? ` · due ${new Date(task.dueDate).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">{task.priority}</Badge>
                    <Badge variant="secondary">{task.status.replaceAll('_', ' ')}</Badge>
                    {task.status !== 'IN_REVIEW' && task.status !== 'DONE' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => submitTask.mutate(task.id)}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Submit
                      </Button>
                    ) : null}
                    {task.status === 'IN_REVIEW' ? (
                      <Button size="sm" onClick={() => completeTask.mutate(task.id)}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </MetricCard>
      ) : null}

      <Dialog open={memberOpen} onOpenChange={setMemberOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add person to project</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Employee</Label>
              <NativeSelect
                value={memberForm.userId}
                onChange={(e) => setMemberForm((f) => ({ ...f, userId: e.target.value }))}
              >
                <option value="">Select</option>
                {(users.data?.items ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {personName(u)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label>Craft</Label>
              <NativeSelect
                value={memberForm.craft}
                onChange={(e) => setMemberForm((f) => ({ ...f, craft: e.target.value }))}
              >
                {['DESIGN', 'COPYWRITING', 'SOCIAL', 'ADS', 'VIDEO', 'ACCOUNT', 'DEVELOPMENT'].map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ),
                )}
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMemberOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!memberForm.userId || addMember.isPending}
              onClick={() => addMember.mutate()}
            >
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add working link</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input
                value={linkForm.title}
                onChange={(e) => setLinkForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Main Canva board"
              />
            </div>
            <div className="space-y-1.5">
              <Label>URL</Label>
              <Input
                value={linkForm.url}
                onChange={(e) => setLinkForm((f) => ({ ...f, url: e.target.value }))}
                placeholder="https://www.canva.com/design/..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <NativeSelect
                value={linkForm.type}
                onChange={(e) => setLinkForm((f) => ({ ...f, type: e.target.value }))}
              >
                {['CANVA', 'FIGMA', 'DRIVE', 'DROPBOX', 'NOTION', 'OTHER'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!linkForm.title || !linkForm.url || createLink.isPending}
              onClick={() => createLink.mutate()}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assetOpen} onOpenChange={setAssetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New design / copy asset</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                value={assetForm.name}
                onChange={(e) => setAssetForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Kind</Label>
                <NativeSelect
                  value={assetForm.kind}
                  onChange={(e) => setAssetForm((f) => ({ ...f, kind: e.target.value }))}
                >
                  {['DESIGN', 'IMAGE', 'COPY', 'CAROUSEL', 'VIDEO', 'DOCUMENT'].map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Assignee</Label>
                <NativeSelect
                  value={assetForm.assigneeId}
                  onChange={(e) => setAssetForm((f) => ({ ...f, assigneeId: e.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.user.id} value={m.user.id}>
                      {personName(m.user)} ({m.craft})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Canva URL</Label>
              <Input
                value={assetForm.canvaUrl}
                onChange={(e) => setAssetForm((f) => ({ ...f, canvaUrl: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Copy text</Label>
              <Textarea
                value={assetForm.copyText}
                onChange={(e) => setAssetForm((f) => ({ ...f, copyText: e.target.value }))}
                placeholder="For copywriter deliverables"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssetOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!assetForm.name || createAsset.isPending}
              onClick={() => createAsset.mutate()}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={postOpen} onOpenChange={setPostOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule social post</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input
                value={postForm.title}
                onChange={(e) => setPostForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Platform</Label>
                <NativeSelect
                  value={postForm.platform}
                  onChange={(e) => setPostForm((f) => ({ ...f, platform: e.target.value }))}
                >
                  {['INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'LINKEDIN', 'X', 'YOUTUBE'].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Schedule</Label>
                <Input
                  type="datetime-local"
                  value={postForm.scheduledAt}
                  onChange={(e) => setPostForm((f) => ({ ...f, scheduledAt: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Caption / copy</Label>
              <Textarea
                value={postForm.caption}
                onChange={(e) => setPostForm((f) => ({ ...f, caption: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Canva creative</Label>
              <Input
                value={postForm.canvaUrl}
                onChange={(e) => setPostForm((f) => ({ ...f, canvaUrl: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPostOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!postForm.title || createPost.isPending}
              onClick={() => createPost.mutate()}
            >
              Save post
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={adOpen} onOpenChange={setAdOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New ad</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                value={adForm.name}
                onChange={(e) => setAdForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Platform</Label>
                <NativeSelect
                  value={adForm.platform}
                  onChange={(e) => setAdForm((f) => ({ ...f, platform: e.target.value }))}
                >
                  {['INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'LINKEDIN'].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Budget</Label>
                <Input
                  value={adForm.budget}
                  onChange={(e) => setAdForm((f) => ({ ...f, budget: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Ad copy</Label>
              <Textarea
                value={adForm.copyText}
                onChange={(e) => setAdForm((f) => ({ ...f, copyText: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Canva creative</Label>
              <Input
                value={adForm.canvaUrl}
                onChange={(e) => setAdForm((f) => ({ ...f, canvaUrl: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!adForm.name || createAd.isPending} onClick={() => createAd.mutate()}>
              Create ad
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={taskOpen} onOpenChange={setTaskOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign task</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Task</Label>
              <Input
                value={taskForm.name}
                onChange={(e) => setTaskForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Kind</Label>
                <NativeSelect
                  value={taskForm.kind}
                  onChange={(e) => setTaskForm((f) => ({ ...f, kind: e.target.value }))}
                >
                  {['DESIGN', 'COPY', 'SOCIAL', 'ADS', 'VIDEO', 'GENERAL'].map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Assignee</Label>
                <NativeSelect
                  value={taskForm.assigneeId}
                  onChange={(e) => setTaskForm((f) => ({ ...f, assigneeId: e.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.user.id} value={m.user.id}>
                      {personName(m.user)} ({m.craft})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTaskOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!taskForm.name || createTask.isPending}
              onClick={() => createTask.mutate()}
            >
              Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
