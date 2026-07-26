export type CalendarView = 'personal' | 'team' | 'project' | 'milestones';

export type CalendarEventType =
  | 'TASK_DUE'
  | 'MEETING'
  | 'CONTENT'
  | 'LEAVE'
  | 'MILESTONE'
  | 'DELIVERABLE'
  | 'DEADLINE'
  | 'CUSTOM';

export type UnifiedCalendarEvent = {
  id: string;
  type: CalendarEventType | string;
  title: string;
  description?: string | null;
  startsAt: string | null;
  endsAt?: string | null;
  allDay?: boolean;
  sourceType?: string | null;
  sourceId?: string | null;
  ownerId?: string | null;
  clientId?: string | null;
  projectId?: string | null;
  teamId?: string | null;
  meta?: Record<string, unknown>;
  conflictIds?: string[];
};

export type CapacityMember = {
  userId: string;
  name: string;
  taskCount: number;
  meetingCount: number;
  leaveDays: number;
  available: boolean;
  loadScore: number;
};

export type CalendarResponse = {
  view: CalendarView;
  from: string;
  to: string;
  events: UnifiedCalendarEvent[];
  capacity: {
    members: CapacityMember[];
    summary: Record<string, number>;
  } | null;
  integrations?: {
    googleCalendar: string;
    outlookCalendar: string;
  };
};
