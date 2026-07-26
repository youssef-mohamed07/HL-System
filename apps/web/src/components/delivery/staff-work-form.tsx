'use client';

import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Input, Label, Textarea } from '@hl/ui';
import { FileUp, Loader2, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { isAudioUrl, isImageUrl, isVideoUrl, uploadLocalFile } from '@/lib/upload';
import { useAuthStore } from '@/stores/auth-store';

type Props = {
  deliverableId: string;
  initialAssetUrl?: string | null;
  initialCanvaUrl?: string | null;
  initialCopyText?: string | null;
  status: string;
  onSubmitted?: () => void;
};

export function StaffWorkForm({
  deliverableId,
  initialAssetUrl,
  initialCanvaUrl,
  initialCopyText,
  status,
  onSubmitted,
}: Props) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [assetUrl, setAssetUrl] = useState(initialAssetUrl ?? '');
  const [canvaUrl, setCanvaUrl] = useState(initialCanvaUrl ?? '');
  const [copyText, setCopyText] = useState(initialCopyText ?? '');
  const [note, setNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState<string | null>(null);

  const locked = status === 'APPROVED';

  const save = useMutation({
    mutationFn: (submit: boolean) => {
      const body = {
        assetUrl: assetUrl || null,
        canvaUrl: canvaUrl || null,
        copyText: copyText || null,
        submissionNote: note || undefined,
      };
      if (submit) {
        return apiFetch(`/deliverables/${deliverableId}/submit`, {
          method: 'POST',
          accessToken: accessToken!,
          body: JSON.stringify(body),
        });
      }
      return apiFetch(`/deliverables/${deliverableId}/work`, {
        method: 'PATCH',
        accessToken: accessToken!,
        body: JSON.stringify(body),
      });
    },
    onSuccess: (_data, submit) => {
      void qc.invalidateQueries({ queryKey: ['deliverables'] });
      void qc.invalidateQueries({ queryKey: ['review-detail'] });
      void qc.invalidateQueries({ queryKey: ['os-dashboard-deliverables'] });
      toast.success(submit ? 'Submitted for review' : 'Work saved');
      if (submit) onSubmitted?.();
    },
    onError: (e: Error) => toast.error(e.message || 'Could not save work'),
  });

  const onPick = async (file: File | null) => {
    if (!file || !accessToken || locked) return;
    setUploading(true);
    setProgress(0);
    setFileName(file.name);
    try {
      const uploaded = await uploadLocalFile(file, accessToken, setProgress);
      setAssetUrl(uploaded.publicUrl);
      toast.success('File uploaded');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Upload failed');
      setFileName(null);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        disabled={locked || uploading}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!locked) void onPick(e.dataTransfer.files?.[0] ?? null);
        }}
        className="flex w-full items-center gap-3 rounded-2xl border border-dashed bg-muted/20 px-4 py-4 text-left transition hover:border-primary/40 hover:bg-primary/5 disabled:opacity-50"
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept="image/*,video/*,audio/*,.pdf,.zip,.psd,.ai,.fig"
          disabled={locked || uploading}
          onChange={(e) => void onPick(e.target.files?.[0] ?? null)}
        />
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-background shadow-sm">
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
          ) : (
            <FileUp className="h-4 w-4 text-primary" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium">
            {uploading ? `Uploading… ${progress}%` : 'Upload from device'}
          </span>
          <span className="block text-xs text-muted-foreground">Photo, video, audio, or PDF</span>
        </span>
      </button>

      {assetUrl ? (
        <div className="space-y-2 rounded-2xl border bg-muted/15 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-medium">{fileName || 'Attached file'}</p>
            {!locked ? (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2"
                onClick={() => {
                  setAssetUrl('');
                  setFileName(null);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
          {isImageUrl(assetUrl) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={assetUrl}
              alt="Upload preview"
              className="max-h-36 w-full rounded-xl object-cover"
            />
          ) : null}
          {isVideoUrl(assetUrl) ? (
            <video src={assetUrl} controls className="max-h-36 w-full rounded-xl" />
          ) : null}
          {isAudioUrl(assetUrl) ? <audio src={assetUrl} controls className="w-full" /> : null}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label className="text-xs">Canva / link</Label>
        <Input
          value={canvaUrl}
          disabled={locked}
          placeholder="https://www.canva.com/…"
          onChange={(e) => setCanvaUrl(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Copy / notes</Label>
        <Textarea
          value={copyText}
          disabled={locked}
          placeholder="Paste copy or handoff notes…"
          className="min-h-[72px]"
          onChange={(e) => setCopyText(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Note to reviewer</Label>
        <Input
          value={note}
          disabled={locked}
          placeholder="Ready for review"
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      {!locked ? (
        <div className="flex gap-2 pt-1">
          <Button
            variant="outline"
            className="flex-1"
            disabled={save.isPending || uploading}
            onClick={() => save.mutate(false)}
          >
            Save
          </Button>
          <Button
            className="flex-1"
            disabled={save.isPending || uploading || (!assetUrl && !canvaUrl && !copyText)}
            onClick={() => save.mutate(true)}
          >
            <Send className="h-3.5 w-3.5" />
            Submit
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Approved — locked.</p>
      )}
    </div>
  );
}
