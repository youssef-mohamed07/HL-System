export const NOTIFICATION_TOPICS = [
  { key: 'task.assigned', label: 'Task assigned', group: 'Tasks' },
  { key: 'task.deadline', label: 'Task deadline', group: 'Tasks' },
  { key: 'approval.deliverable', label: 'Deliverable approval', group: 'Approvals' },
  { key: 'approval.content', label: 'Content approval', group: 'Approvals' },
  { key: 'comment.new', label: 'New comment', group: 'Comments' },
  { key: 'meeting.reminder', label: 'Meeting reminder', group: 'Meetings' },
  { key: 'deliverable.submitted', label: 'Deliverable submitted', group: 'Delivery' },
  { key: 'invoice.sent', label: 'Invoice update', group: 'Finance' },
  { key: 'ticket.assigned', label: 'Ticket assigned', group: 'Help Desk' },
  { key: 'ticket.escalated', label: 'Ticket escalated', group: 'Help Desk' },
  { key: 'ticket.sla_breach', label: 'Ticket SLA breach', group: 'Help Desk' },
  { key: 'ticket.status', label: 'Ticket status', group: 'Help Desk' },
  { key: 'brief.submitted', label: 'Brief submitted', group: 'Briefs' },
  { key: 'message.new', label: 'New message', group: 'Messaging' },
] as const;

export type NotificationTopicKey = (typeof NOTIFICATION_TOPICS)[number]['key'];

export const CHANNELS = [
  { key: 'IN_APP', label: 'In-app', status: 'live' },
  { key: 'EMAIL', label: 'Email', status: 'live' },
  { key: 'SLACK', label: 'Slack', status: 'ready' },
  { key: 'WHATSAPP', label: 'WhatsApp', status: 'ready' },
] as const;

export function topicAllowed(
  topics: Record<string, boolean> | null | undefined,
  type: string,
): boolean {
  if (!topics || Object.keys(topics).length === 0) return true;
  if (type in topics) return topics[type] !== false;
  const prefix = type.split('.')[0];
  const wildcard = `${prefix}.*`;
  if (wildcard in topics) return topics[wildcard] !== false;
  return true;
}
