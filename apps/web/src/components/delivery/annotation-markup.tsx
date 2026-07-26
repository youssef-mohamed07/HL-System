'use client';

import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Input, NativeSelect, Textarea, cn } from '@hl/ui';
import { Check, MousePointer2, Pencil, Clock3, FileText } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { isImageUrl, isPdfUrl, isVideoUrl } from '@/lib/upload';
import { useAuthStore } from '@/stores/auth-store';

type AnnotationKind = 'PIN' | 'DRAW' | 'TIMESTAMP' | 'PAGE';

type Annotation = {
  id: string;
  kind: AnnotationKind;
  body: string;
  x?: number | null;
  y?: number | null;
  pathJson?: Array<{ x: number; y: number }> | null;
  pageNumber?: number | null;
  timestampSec?: number | null;
  color?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  author?: { firstName?: string; lastName?: string; email?: string } | null;
  version?: { id: string; version: number; assetUrl?: string | null } | null;
};

type VersionRow = {
  id: string;
  version: number;
  assetUrl?: string | null;
  changeNotes?: string | null;
  createdAt: string;
  _count?: { annotations: number };
};

type Tool = AnnotationKind;

function authorLabel(a?: Annotation['author']) {
  if (!a) return 'Someone';
  const name = `${a.firstName ?? ''} ${a.lastName ?? ''}`.trim();
  return name || a.email || 'Someone';
}

export function AnnotationMarkup({
  deliverableId,
  assetUrl,
}: {
  deliverableId: string;
  assetUrl?: string | null;
}) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const canWrite = useAuthStore((s) => s.can('comment:write'));
  const qc = useQueryClient();
  const mediaRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [tool, setTool] = useState<Tool>('PIN');
  const [body, setBody] = useState('');
  const [pageNumber, setPageNumber] = useState('1');
  const [drawing, setDrawing] = useState<Array<{ x: number; y: number }>>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [versionId, setVersionId] = useState<string>('');
  const [compareLeft, setCompareLeft] = useState('');
  const [compareRight, setCompareRight] = useState('');
  const [compareMode, setCompareMode] = useState(false);

  const versions = useQuery({
    queryKey: ['deliverable-versions', deliverableId, accessToken],
    enabled: Boolean(accessToken && deliverableId),
    queryFn: () =>
      apiFetch<VersionRow[]>(`/approvals/deliverables/${deliverableId}/versions`, {
        accessToken: accessToken!,
      }),
  });

  const activeVersionId = versionId || versions.data?.[versions.data.length - 1]?.id || '';

  const annotations = useQuery({
    queryKey: ['annotations', deliverableId, activeVersionId, accessToken],
    enabled: Boolean(accessToken && deliverableId),
    queryFn: () => {
      const q = new URLSearchParams({ deliverableId });
      if (activeVersionId) q.set('versionId', activeVersionId);
      return apiFetch<Annotation[]>(`/approvals/annotations?${q}`, {
        accessToken: accessToken!,
      });
    },
  });

  const compare = useQuery({
    queryKey: ['version-compare', deliverableId, compareLeft, compareRight, accessToken],
    enabled: Boolean(accessToken && compareMode && compareLeft && compareRight),
    queryFn: () =>
      apiFetch<{
        left: VersionRow & { annotations: Annotation[] };
        right: VersionRow & { annotations: Annotation[] };
        summary: {
          leftAnnotations: number;
          rightAnnotations: number;
          leftOpen: number;
          rightOpen: number;
        };
      }>(
        `/approvals/deliverables/${deliverableId}/versions/compare?leftId=${compareLeft}&rightId=${compareRight}`,
        { accessToken: accessToken! },
      ),
  });

  const create = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch('/approvals/annotations', {
        method: 'POST',
        accessToken: accessToken!,
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setBody('');
      setDrawing([]);
      void qc.invalidateQueries({ queryKey: ['annotations', deliverableId] });
      void qc.invalidateQueries({ queryKey: ['deliverable-versions', deliverableId] });
    },
  });

  const resolve = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/approvals/annotations/${id}`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify({ resolved: true }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['annotations', deliverableId] }),
  });

  const activeAsset =
    versions.data?.find((v) => v.id === activeVersionId)?.assetUrl || assetUrl || '';
  const image = activeAsset && isImageUrl(activeAsset);
  const video = activeAsset && isVideoUrl(activeAsset);
  const pdf = activeAsset && isPdfUrl(activeAsset);

  const openCount = useMemo(
    () => (annotations.data ?? []).filter((a) => !a.resolvedAt).length,
    [annotations.data],
  );

  function relPoint(clientX: number, clientY: number) {
    const el = canvasRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    };
  }

  function placePin(e: React.MouseEvent) {
    if (!canWrite || tool !== 'PIN' || !body.trim()) return;
    const pt = relPoint(e.clientX, e.clientY);
    if (!pt) return;
    create.mutate({
      deliverableId,
      versionId: activeVersionId || undefined,
      kind: 'PIN',
      body: body.trim(),
      x: pt.x,
      y: pt.y,
      color: '#E11D48',
    });
  }

  function startDraw(e: React.MouseEvent) {
    if (!canWrite || tool !== 'DRAW') return;
    const pt = relPoint(e.clientX, e.clientY);
    if (!pt) return;
    setIsDrawing(true);
    setDrawing([pt]);
  }

  function moveDraw(e: React.MouseEvent) {
    if (!isDrawing) return;
    const pt = relPoint(e.clientX, e.clientY);
    if (!pt) return;
    setDrawing((prev) => [...prev, pt]);
  }

  function endDraw() {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (!canWrite || !body.trim() || drawing.length < 2) {
      setDrawing([]);
      return;
    }
    create.mutate({
      deliverableId,
      versionId: activeVersionId || undefined,
      kind: 'DRAW',
      body: body.trim(),
      pathJson: drawing,
      color: '#2563EB',
    });
  }

  function addTimestamp() {
    if (!canWrite || !body.trim()) return;
    const sec = mediaRef.current?.currentTime ?? 0;
    create.mutate({
      deliverableId,
      versionId: activeVersionId || undefined,
      kind: 'TIMESTAMP',
      body: body.trim(),
      timestampSec: Number(sec.toFixed(2)),
      color: '#CA8A04',
    });
  }

  function addPage() {
    if (!canWrite || !body.trim()) return;
    create.mutate({
      deliverableId,
      versionId: activeVersionId || undefined,
      kind: 'PAGE',
      body: body.trim(),
      pageNumber: Math.max(1, Number(pageNumber) || 1),
      x: 0.5,
      y: 0.5,
      color: '#7C3AED',
    });
  }

  const pathD = (pts: Array<{ x: number; y: number }>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x * 100} ${p.y * 100}`).join(' ');

  return (
    <div className="space-y-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          value={activeVersionId}
          onChange={(e) => setVersionId(e.target.value)}
          className="h-9 w-auto min-w-[140px]"
        >
          {(versions.data ?? []).length === 0 ? (
            <option value="">Current asset</option>
          ) : (
            (versions.data ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                v{v.version}
                {v._count?.annotations != null ? ` · ${v._count.annotations} notes` : ''}
              </option>
            ))
          )}
        </NativeSelect>
        <Badge variant="secondary">{openCount} open</Badge>
        <Button
          size="sm"
          variant={compareMode ? 'default' : 'outline'}
          onClick={() => {
            setCompareMode((v) => !v);
            const list = versions.data ?? [];
            if (list.length >= 2) {
              setCompareLeft(list[0]!.id);
              setCompareRight(list[list.length - 1]!.id);
            }
          }}
          disabled={(versions.data ?? []).length < 2}
        >
          Compare versions
        </Button>
      </div>

      {compareMode && compare.data ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[compare.data.left, compare.data.right].map((side, idx) => (
            <div key={side.id} className="rounded-xl border p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-medium">v{side.version}</p>
                <NativeSelect
                  value={idx === 0 ? compareLeft : compareRight}
                  onChange={(e) =>
                    idx === 0 ? setCompareLeft(e.target.value) : setCompareRight(e.target.value)
                  }
                  className="h-8 w-auto"
                >
                  {(versions.data ?? []).map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.version}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              {side.assetUrl && isImageUrl(side.assetUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={side.assetUrl}
                  alt=""
                  className="mb-2 max-h-40 w-full rounded-lg object-cover"
                />
              ) : (
                <p className="mb-2 text-xs text-muted-foreground break-all">
                  {side.assetUrl || 'No asset'}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {(side.annotations ?? []).length} annotations ·{' '}
                {(side.annotations ?? []).filter((a) => !a.resolvedAt).length} open
              </p>
              <ul className="mt-2 max-h-36 space-y-1 overflow-auto text-xs">
                {(side.annotations ?? []).map((a) => (
                  <li key={a.id} className={a.resolvedAt ? 'opacity-50' : ''}>
                    <span className="font-medium">{a.kind}</span> — {a.body}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="md:col-span-2 text-xs text-muted-foreground">
            Open left {compare.data.summary.leftOpen} · open right {compare.data.summary.rightOpen}
          </p>
        </div>
      ) : null}

      {!compareMode ? (
        <>
          <div
            ref={canvasRef}
            className={cn(
              'relative overflow-hidden rounded-xl border bg-muted/20',
              tool === 'DRAW'
                ? 'cursor-crosshair'
                : tool === 'PIN'
                  ? 'cursor-cell'
                  : 'cursor-default',
            )}
            onClick={placePin}
            onMouseDown={startDraw}
            onMouseMove={moveDraw}
            onMouseUp={endDraw}
            onMouseLeave={() => isDrawing && endDraw()}
          >
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeAsset}
                alt=""
                className="max-h-[360px] w-full object-contain"
                draggable={false}
              />
            ) : null}
            {video ? (
              <video
                ref={mediaRef}
                src={activeAsset}
                controls
                className="max-h-[360px] w-full"
                onClick={(e) => e.stopPropagation()}
              />
            ) : null}
            {!image && !video ? (
              <div className="flex h-48 items-center justify-center px-4 text-center text-sm text-muted-foreground">
                {pdf
                  ? 'PDF asset — use Page notes below (preview opens externally).'
                  : activeAsset
                    ? 'Asset loaded — pin/draw works best on images; use timestamp for video.'
                    : 'No asset URL yet. Upload a version first.'}
              </div>
            ) : null}

            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              {(annotations.data ?? [])
                .filter((a) => a.kind === 'DRAW' && Array.isArray(a.pathJson) && !a.resolvedAt)
                .map((a) => (
                  <path
                    key={a.id}
                    d={pathD(a.pathJson as Array<{ x: number; y: number }>)}
                    fill="none"
                    stroke={a.color || '#2563EB'}
                    strokeWidth="1.2"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              {drawing.length > 1 ? (
                <path
                  d={pathD(drawing)}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="1.2"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
            </svg>

            {(annotations.data ?? [])
              .filter((a) => a.kind === 'PIN' && a.x != null && a.y != null && !a.resolvedAt)
              .map((a, idx) => (
                <span
                  key={a.id}
                  title={a.body}
                  className="absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[10px] font-bold text-white shadow"
                  style={{
                    left: `${(a.x ?? 0) * 100}%`,
                    top: `${(a.y ?? 0) * 100}%`,
                    background: a.color || '#E11D48',
                  }}
                >
                  {idx + 1}
                </span>
              ))}
          </div>

          {canWrite ? (
            <div className="space-y-2 rounded-xl border p-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['PIN', MousePointer2, 'Pin'],
                    ['DRAW', Pencil, 'Draw'],
                    ['TIMESTAMP', Clock3, 'Timestamp'],
                    ['PAGE', FileText, 'Page'],
                  ] as const
                ).map(([key, Icon, label]) => (
                  <Button
                    key={key}
                    size="sm"
                    variant={tool === key ? 'default' : 'outline'}
                    onClick={() => setTool(key)}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </Button>
                ))}
              </div>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="What should change?"
                rows={2}
              />
              {tool === 'PAGE' ? (
                <Input
                  type="number"
                  min={1}
                  value={pageNumber}
                  onChange={(e) => setPageNumber(e.target.value)}
                  className="w-28"
                  placeholder="Page #"
                />
              ) : null}
              <div className="flex flex-wrap gap-2">
                {tool === 'PIN' ? (
                  <p className="text-xs text-muted-foreground">Click the asset to drop a pin.</p>
                ) : null}
                {tool === 'DRAW' ? (
                  <p className="text-xs text-muted-foreground">
                    Drag on the asset to draw, then release.
                  </p>
                ) : null}
                {tool === 'TIMESTAMP' ? (
                  <Button
                    size="sm"
                    disabled={!body.trim() || create.isPending}
                    onClick={addTimestamp}
                  >
                    Mark at playhead
                  </Button>
                ) : null}
                {tool === 'PAGE' ? (
                  <Button size="sm" disabled={!body.trim() || create.isPending} onClick={addPage}>
                    Add page note
                  </Button>
                ) : null}
                {pdf && activeAsset ? (
                  <Button asChild size="sm" variant="outline">
                    <a href={activeAsset} target="_blank" rel="noreferrer">
                      Open PDF
                    </a>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          <ul className="space-y-2">
            {(annotations.data ?? []).map((a) => (
              <li
                key={a.id}
                className={cn(
                  'rounded-xl border px-3 py-2 text-sm',
                  a.resolvedAt ? 'opacity-55' : '',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {a.kind}
                      {a.kind === 'TIMESTAMP' && a.timestampSec != null
                        ? ` @ ${a.timestampSec}s`
                        : ''}
                      {a.kind === 'PAGE' && a.pageNumber != null ? ` · p.${a.pageNumber}` : ''}
                    </p>
                    <p>{a.body}</p>
                    <p className="text-[11px] text-muted-foreground">{authorLabel(a.author)}</p>
                  </div>
                  {!a.resolvedAt && canWrite ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={resolve.isPending}
                      onClick={() => resolve.mutate(a.id)}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Resolve
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
            {(annotations.data ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No markup yet.</p>
            ) : null}
          </ul>
        </>
      ) : null}
    </div>
  );
}
