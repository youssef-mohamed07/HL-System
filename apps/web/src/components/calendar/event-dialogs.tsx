'use client';

import { useState } from 'react';
import {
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
  Textarea,
} from '@hl/ui';
import type { UnifiedCalendarEvent } from './types';
import { formatTime, styleForType } from './calendar-utils';

export function CreateEventDialog({
  open,
  onOpenChange,
  onSubmit,
  pending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: {
    title: string;
    startsAt: string;
    endsAt?: string;
    allDay: boolean;
    type: 'CUSTOM' | 'MILESTONE' | 'DEADLINE';
    description?: string;
  }) => void;
  pending?: boolean;
}) {
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [type, setType] = useState<'CUSTOM' | 'MILESTONE' | 'DEADLINE'>('CUSTOM');
  const [description, setDescription] = useState('');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New calendar event</DialogTitle>
          <DialogDescription>Create a custom event, milestone, or deadline.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event title"
            />
          </div>
          <div>
            <Label>Type</Label>
            <NativeSelect
              value={type}
              onChange={(e) => setType(e.target.value as 'CUSTOM' | 'MILESTONE' | 'DEADLINE')}
            >
              <option value="CUSTOM">Custom</option>
              <option value="MILESTONE">Milestone</option>
              <option value="DEADLINE">Deadline</option>
            </NativeSelect>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Starts</Label>
              <Input
                type={allDay ? 'date' : 'datetime-local'}
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div>
              <Label>Ends</Label>
              <Input
                type={allDay ? 'date' : 'datetime-local'}
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
            All day
          </label>
          <div>
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!title || !startsAt || pending}
            onClick={() =>
              onSubmit({
                title,
                startsAt: new Date(startsAt).toISOString(),
                endsAt: endsAt ? new Date(endsAt).toISOString() : undefined,
                allDay,
                type,
                description: description || undefined,
              })
            }
          >
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LeaveRequestDialog({
  open,
  onOpenChange,
  onSubmit,
  pending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: { startsAt: string; endsAt: string; reason?: string }) => void;
  pending?: boolean;
}) {
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [reason, setReason] = useState('');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request leave</DialogTitle>
          <DialogDescription>Submit leave for manager approval.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Start</Label>
            <Input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </div>
          <div>
            <Label>End</Label>
            <Input type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
          <div>
            <Label>Reason</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!startsAt || !endsAt || pending}
            onClick={() =>
              onSubmit({
                startsAt: new Date(startsAt).toISOString(),
                endsAt: new Date(endsAt).toISOString(),
                reason: reason || undefined,
              })
            }
          >
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EventDetailDialog({
  event,
  onClose,
  canDelete,
  onDelete,
  deleting,
}: {
  event: UnifiedCalendarEvent | null;
  onClose: () => void;
  canDelete?: boolean;
  onDelete?: () => void;
  deleting?: boolean;
}) {
  if (!event) return null;
  const style = styleForType(event.type);
  const project = event.meta?.project as { name?: string } | undefined;
  const hasConflict = (event.conflictIds?.length ?? 0) > 0;
  const isStored = !event.id.includes(':');

  return (
    <Dialog open={Boolean(event)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{event.title}</DialogTitle>
          <DialogDescription>
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-xs ring-1 ${style.bg} ${style.text} ${style.ring}`}
            >
              {style.label}
            </span>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          <p>
            <span className="text-muted-foreground">When: </span>
            {event.startsAt
              ? event.allDay
                ? new Date(event.startsAt).toLocaleDateString()
                : `${new Date(event.startsAt).toLocaleString()}${
                    event.endsAt ? ` – ${formatTime(event.endsAt)}` : ''
                  }`
              : '—'}
          </p>
          {project?.name ? (
            <p>
              <span className="text-muted-foreground">Project: </span>
              {project.name}
            </p>
          ) : null}
          {event.description ? <p className="text-muted-foreground">{event.description}</p> : null}
          {hasConflict ? (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-rose-700 dark:text-rose-300">
              Conflict detected with {event.conflictIds!.length} other event
              {event.conflictIds!.length === 1 ? '' : 's'}.
            </p>
          ) : null}
        </div>
        <DialogFooter>
          {canDelete && isStored && onDelete ? (
            <Button variant="destructive" disabled={deleting} onClick={onDelete}>
              Delete
            </Button>
          ) : null}
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
