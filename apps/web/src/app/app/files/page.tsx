'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
  cn,
} from '@hl/ui';
import {
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  Files,
  Folder,
  HardDrive,
  Link2,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { PageHeader } from '@/components/os/page-header';
import { StatsCard } from '@/components/os/stats-card';

type FolderRow = { id: string; key: string; name: string; fileCount: number };
type FileRow = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  version: number;
  folder?: { id: string; key: string; name: string } | null;
  client?: { id: string; name: string } | null;
  createdBy?: { id: string; firstName?: string; lastName?: string } | null;
  versions?: Array<{ id: string; version: number; fileName: string; sizeBytes?: number }>;
  createdAt?: string | null;
};

type Summary = {
  totalFiles: number;
  totalBytes: number;
  clients: Array<{ id: string; name: string; fileCount: number }>;
};

type KindFilter = 'ALL' | 'IMAGE' | 'PDF' | 'DOC' | 'OTHER';

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function extOf(name: string) {
  const i = name.lastIndexOf('.');
  if (i < 0) return '';
  return name.slice(i + 1).toLowerCase();
}

function fileKind(file: Pick<FileRow, 'mimeType' | 'fileName'>): KindFilter {
  const mime = file.mimeType.toLowerCase();
  const ext = extOf(file.fileName);
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
    return 'IMAGE';
  }
  if (mime === 'application/pdf' || ext === 'pdf') return 'PDF';
  if (
    mime.includes('word') ||
    mime.includes('document') ||
    mime.includes('sheet') ||
    mime.includes('presentation') ||
    ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf'].includes(ext)
  ) {
    return 'DOC';
  }
  return 'OTHER';
}

function typeLabel(file: Pick<FileRow, 'mimeType' | 'fileName'>) {
  const ext = extOf(file.fileName);
  if (ext) return ext.toUpperCase();
  const mime = file.mimeType.toLowerCase();
  if (mime.startsWith('image/')) return mime.replace('image/', '').toUpperCase();
  if (mime === 'application/pdf') return 'PDF';
  if (mime.includes('word')) return 'DOCX';
  if (mime.includes('sheet')) return 'XLSX';
  if (mime.includes('presentation')) return 'PPTX';
  return 'FILE';
}

function FileIcon({ kind }: { kind: KindFilter }) {
  const cls = 'h-4 w-4';
  switch (kind) {
    case 'IMAGE':
      return <FileImage className={cn(cls, 'text-fuchsia-600')} />;
    case 'PDF':
      return <FileText className={cn(cls, 'text-rose-600')} />;
    case 'DOC':
      return <FileSpreadsheet className={cn(cls, 'text-sky-600')} />;
    default:
      return <FileText className={cn(cls, 'text-muted-foreground')} />;
  }
}

function kindTone(kind: KindFilter) {
  switch (kind) {
    case 'IMAGE':
      return 'bg-fuchsia-500/10 text-fuchsia-700';
    case 'PDF':
      return 'bg-rose-500/10 text-rose-700';
    case 'DOC':
      return 'bg-sky-500/10 text-sky-700';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

function personName(u?: { firstName?: string; lastName?: string } | null) {
  if (!u) return null;
  return `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || null;
}

export default function FilesPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('file:write'));
  const canDelete = useAuthStore((s) => s.can('file:delete') || s.can('file:write'));
  const canPickClient = useAuthStore((s) => s.can('crm:read'));
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);

  const [clientId, setClientId] = useState('');
  const [folderId, setFolderId] = useState('');
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFolderId, setUploadFolderId] = useState('');
  const [parentFileId, setParentFileId] = useState('');
  const [shareNote, setShareNote] = useState<string | null>(null);

  const summary = useQuery({
    queryKey: ['files-summary', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<Summary>('/files/summary', { accessToken: accessToken! }),
  });

  const clients = useQuery({
    queryKey: ['crm-clients-mini', accessToken],
    enabled: Boolean(accessToken) && canPickClient,
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string }> }>('/crm/clients?limit=100', {
        accessToken: accessToken!,
      }),
  });

  const effectiveClientId = clientId || summary.data?.clients?.[0]?.id || '';

  const folders = useQuery({
    queryKey: ['files-folders', effectiveClientId, accessToken],
    enabled: Boolean(accessToken) && Boolean(effectiveClientId || !canPickClient),
    queryFn: () =>
      apiFetch<FolderRow[]>(
        `/files/folders${effectiveClientId ? `?clientId=${effectiveClientId}` : ''}`,
        { accessToken: accessToken! },
      ),
  });

  const filesQs = useMemo(() => {
    const p = new URLSearchParams();
    if (effectiveClientId) p.set('clientId', effectiveClientId);
    if (folderId) p.set('folderId', folderId);
    if (search.trim()) p.set('search', search.trim());
    const q = p.toString();
    return q ? `?${q}` : '';
  }, [effectiveClientId, folderId, search]);

  const files = useQuery({
    queryKey: ['files-list', filesQs, accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<FileRow[]>(`/files${filesQs}`, { accessToken: accessToken! }),
  });

  const list = useMemo(() => {
    const rows = files.data ?? [];
    if (kindFilter === 'ALL') return rows;
    return rows.filter((f) => fileKind(f) === kindFilter);
  }, [files.data, kindFilter]);

  useEffect(() => {
    if (!selectedId && list.length) setSelectedId(list[0]!.id);
  }, [list, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    if (!list.some((f) => f.id === selectedId)) setSelectedId(list[0]?.id ?? null);
  }, [list, selectedId]);

  const selected = useMemo(() => list.find((f) => f.id === selectedId) ?? null, [list, selectedId]);

  const kindCounts = useMemo(() => {
    const rows = files.data ?? [];
    const counts: Record<KindFilter, number> = {
      ALL: rows.length,
      IMAGE: 0,
      PDF: 0,
      DOC: 0,
      OTHER: 0,
    };
    for (const f of rows) counts[fileKind(f)] += 1;
    return counts;
  }, [files.data]);

  const clientFiles = useMemo(() => {
    if (!effectiveClientId) return summary.data?.totalFiles ?? 0;
    return (
      summary.data?.clients?.find((c) => c.id === effectiveClientId)?.fileCount ??
      files.data?.length ??
      0
    );
  }, [summary.data, effectiveClientId, files.data]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['files-list'] });
    void qc.invalidateQueries({ queryKey: ['files-folders'] });
    void qc.invalidateQueries({ queryKey: ['files-summary'] });
  };

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const body = new FormData();
      body.append('file', file);
      if (effectiveClientId) body.append('clientId', effectiveClientId);
      const folder = uploadFolderId || folderId;
      if (folder) body.append('folderId', folder);
      if (parentFileId) body.append('parentFileId', parentFileId);
      return apiFetch<FileRow>('/files/upload', {
        method: 'POST',
        accessToken: accessToken!,
        body,
      });
    },
    onSuccess: (file) => {
      setParentFileId('');
      setUploadOpen(false);
      setUploadFolderId('');
      if (file?.id) setSelectedId(file.id);
      invalidate();
    },
  });

  const download = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiFetch<{ downloadUrl: string; fileName: string }>(
        `/files/${id}/download-url`,
        { method: 'POST', accessToken: accessToken! },
      );
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
      return res;
    },
  });

  const share = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ message: string }>(`/files/${id}/share`, {
        method: 'POST',
        accessToken: accessToken!,
      }),
    onSuccess: (res) => {
      setShareNote(res.message || 'Share link prepared.');
      window.setTimeout(() => setShareNote(null), 4000);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/files/${id}`, { method: 'DELETE', accessToken: accessToken! }),
    onSuccess: () => {
      setSelectedId(null);
      invalidate();
    },
  });

  const clientOptions = useMemo(() => {
    const counts = new Map((summary.data?.clients ?? []).map((c) => [c.id, c.fileCount] as const));
    const base = canPickClient ? (clients.data?.items ?? []) : (summary.data?.clients ?? []);
    return base.map((c) => ({
      id: c.id,
      name: c.name,
      fileCount: counts.get(c.id) ?? ('fileCount' in c ? Number(c.fileCount) : 0),
    }));
  }, [canPickClient, clients.data, summary.data]);

  const activeFolderName =
    (folders.data ?? []).find((f) => f.id === folderId)?.name ?? 'All folders';

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Delivery"
        title="File Manager"
        description="Client folders, brand assets, versions, and downloads — one place for the whole team."
        actions={
          canWrite ? (
            <Button
              size="sm"
              disabled={!effectiveClientId}
              onClick={() => {
                setUploadFolderId(folderId);
                setUploadOpen(true);
              }}
            >
              <Upload className="mr-1.5 h-4 w-4" />
              Upload
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="Files (tenant)"
          value={summary.data?.totalFiles ?? 0}
          delta={`${clientFiles} for this client`}
          icon={Files}
        />
        <StatsCard
          label="Storage"
          value={formatBytes(summary.data?.totalBytes ?? 0)}
          icon={HardDrive}
          delay={0.04}
        />
        <StatsCard
          label="Clients with files"
          value={summary.data?.clients?.filter((c) => c.fileCount > 0).length ?? 0}
          delta={`${summary.data?.clients?.length ?? 0} total clients`}
          icon={Users}
          delay={0.08}
        />
        <StatsCard
          label="In view"
          value={list.length}
          delta={activeFolderName}
          icon={Folder}
          delay={0.12}
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {canPickClient ? (
            <NativeSelect
              value={effectiveClientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setFolderId('');
                setSelectedId(null);
              }}
              className="h-9 min-w-[200px]"
            >
              <option value="">Select client</option>
              {clientOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.fileCount ? ` (${c.fileCount})` : ''}
                </option>
              ))}
            </NativeSelect>
          ) : null}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files…"
              className="h-9 w-56 pl-9"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['ALL', 'All types'],
              ['IMAGE', 'Images'],
              ['PDF', 'PDFs'],
              ['DOC', 'Docs'],
              ['OTHER', 'Other'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setKindFilter(key)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition',
                kindFilter === key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
              <span className="ml-1 opacity-70">{kindCounts[key]}</span>
            </button>
          ))}
        </div>
      </div>

      {!effectiveClientId ? (
        <div className="rounded-[22px] border border-dashed border-border/80 px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">Pick a client to browse their folders.</p>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[220px_1fr_300px]">
          <aside className="h-fit space-y-1 rounded-[22px] border border-border/70 bg-card/60 p-3">
            <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Folders
            </p>
            <button
              type="button"
              onClick={() => setFolderId('')}
              className={cn(
                'flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition',
                !folderId ? 'bg-primary/10 font-medium text-primary' : 'hover:bg-muted/50',
              )}
            >
              <Folder className="h-4 w-4" />
              All folders
            </button>
            {(folders.data ?? []).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFolderId(f.id)}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition',
                  folderId === f.id
                    ? 'bg-primary/10 font-medium text-primary'
                    : 'hover:bg-muted/50',
                )}
              >
                <span className="flex min-w-0 items-center gap-2 truncate">
                  <Folder className="h-4 w-4 shrink-0" />
                  <span className="truncate">{f.name}</span>
                </span>
                <Badge variant="secondary" className="shrink-0">
                  {f.fileCount}
                </Badge>
              </button>
            ))}
          </aside>

          <section className="space-y-3">
            {list.length === 0 ? (
              <div className="rounded-[22px] border border-dashed border-border/80 px-6 py-14 text-center">
                <p className="text-sm text-muted-foreground">No files in this view.</p>
                {canWrite ? (
                  <Button
                    className="mt-4"
                    size="sm"
                    onClick={() => {
                      setUploadFolderId(folderId);
                      setUploadOpen(true);
                    }}
                  >
                    Upload a file
                  </Button>
                ) : null}
              </div>
            ) : (
              list.map((file) => {
                const kind = fileKind(file);
                const active = selectedId === file.id;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setSelectedId(file.id)}
                    className={cn(
                      'flex w-full items-start gap-4 rounded-[20px] border px-4 py-4 text-left transition',
                      active
                        ? 'border-primary/40 bg-primary/5 shadow-sm'
                        : 'border-border/70 bg-card/60 hover:border-primary/25 hover:bg-muted/30',
                    )}
                  >
                    <span className={cn('mt-0.5 rounded-2xl p-2.5', kindTone(kind))}>
                      <FileIcon kind={kind} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="truncate text-sm font-semibold">{file.fileName}</p>
                        <Badge variant="outline" className="shrink-0 font-medium">
                          {typeLabel(file)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {file.folder?.name ?? 'Unfiled'}
                        {' · '}v{file.version}
                        {' · '}
                        {formatBytes(file.sizeBytes)}
                        {file.versions?.length ? ` · ${file.versions.length + 1} versions` : ''}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </section>

          <aside className="h-fit space-y-5 rounded-[22px] border border-border/70 bg-card/70 p-5 xl:sticky xl:top-24">
            {!selected ? (
              <div className="py-12 text-center">
                <Files className="mx-auto h-8 w-8 text-muted-foreground/50" />
                <p className="mt-3 text-sm text-muted-foreground">
                  Select a file to preview actions.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <span className={cn('inline-flex rounded-2xl p-3', kindTone(fileKind(selected)))}>
                    <FileIcon kind={fileKind(selected)} />
                  </span>
                  <h3 className="text-lg font-semibold leading-snug">{selected.fileName}</h3>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">{typeLabel(selected)}</Badge>
                    <Badge variant="secondary">{selected.folder?.name ?? 'Unfiled'}</Badge>
                    <Badge variant="secondary">v{selected.version}</Badge>
                  </div>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Size</dt>
                      <dd className="font-medium">{formatBytes(selected.sizeBytes)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Client</dt>
                      <dd className="truncate font-medium">{selected.client?.name ?? '—'}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Uploaded by</dt>
                      <dd className="truncate font-medium">
                        {personName(selected.createdBy) ?? '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Added</dt>
                      <dd className="font-medium">
                        {selected.createdAt
                          ? new Date(selected.createdAt).toLocaleDateString()
                          : '—'}
                      </dd>
                    </div>
                  </dl>
                </div>

                {(selected.versions?.length ?? 0) > 0 ? (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold">Versions</p>
                    <ul className="space-y-1.5 text-sm">
                      <li className="rounded-xl bg-muted/40 px-3 py-2">
                        v{selected.version} · current · {formatBytes(selected.sizeBytes)}
                      </li>
                      {selected.versions!.map((v) => (
                        <li key={v.id} className="rounded-xl border border-border/60 px-3 py-2">
                          v{v.version} · {v.fileName}
                          {v.sizeBytes != null ? ` · ${formatBytes(v.sizeBytes)}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="flex flex-col gap-2">
                  <Button
                    onClick={() => download.mutate(selected.id)}
                    disabled={download.isPending}
                  >
                    <Download className="mr-1.5 h-4 w-4" />
                    Download
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => share.mutate(selected.id)}
                    disabled={share.isPending}
                  >
                    <Link2 className="mr-1.5 h-4 w-4" />
                    Share
                  </Button>
                  {canWrite ? (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setParentFileId(selected.id);
                        setUploadFolderId(selected.folder?.id ?? folderId);
                        setUploadOpen(true);
                      }}
                    >
                      Upload new version
                    </Button>
                  ) : null}
                  {canDelete ? (
                    <Button
                      variant="outline"
                      className="text-rose-700 hover:text-rose-800"
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(selected.id)}
                    >
                      <Trash2 className="mr-1.5 h-4 w-4" />
                      Delete
                    </Button>
                  ) : null}
                </div>

                {shareNote ? (
                  <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800">
                    {shareNote}
                  </p>
                ) : null}
              </>
            )}
          </aside>
        </div>
      )}

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{parentFileId ? 'Upload new version' : 'Upload file'}</DialogTitle>
            <DialogDescription>
              {parentFileId
                ? 'This file will be stored as the next version of the selected asset.'
                : 'Choose a folder, then pick a file from your device.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Folder</Label>
              <NativeSelect
                value={uploadFolderId}
                onChange={(e) => setUploadFolderId(e.target.value)}
                className="h-10 w-full"
                disabled={Boolean(parentFileId)}
              >
                <option value="">Auto / current</option>
                {(folders.data ?? []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {parentFileId ? (
              <p className="rounded-xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                Versioning against the selected file. Clear by closing and uploading normally.
              </p>
            ) : null}
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload.mutate(f);
                e.target.value = '';
              }}
            />
            <Button
              className="w-full"
              disabled={!effectiveClientId || upload.isPending}
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="mr-1.5 h-4 w-4" />
              {upload.isPending ? 'Uploading…' : 'Choose file'}
            </Button>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setUploadOpen(false);
                setParentFileId('');
              }}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
