export const CrmClientStatus = {
  LEAD: 'LEAD',
  QUALIFIED: 'QUALIFIED',
  PROPOSAL_SENT: 'PROPOSAL_SENT',
  NEGOTIATION: 'NEGOTIATION',
  ACTIVE: 'ACTIVE',
  ON_HOLD: 'ON_HOLD',
  COMPLETED: 'COMPLETED',
  LOST: 'LOST',
  ARCHIVED: 'ARCHIVED',
} as const;

export type CrmClientStatusValue = (typeof CrmClientStatus)[keyof typeof CrmClientStatus];

export const CrmPriority = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
} as const;

export type CrmPriorityValue = (typeof CrmPriority)[keyof typeof CrmPriority];

export const CrmActivityType = {
  CALL: 'CALL',
  EMAIL: 'EMAIL',
  MEETING: 'MEETING',
  WHATSAPP: 'WHATSAPP',
  NOTE: 'NOTE',
  STATUS_CHANGE: 'STATUS_CHANGE',
  FILE_UPLOAD: 'FILE_UPLOAD',
  CONTRACT_SIGNED: 'CONTRACT_SIGNED',
  OTHER: 'OTHER',
} as const;

export type CrmActivityTypeValue = (typeof CrmActivityType)[keyof typeof CrmActivityType];

export const CrmContractStatus = {
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  SIGNED: 'SIGNED',
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  CANCELLED: 'CANCELLED',
} as const;

export type CrmContractStatusValue = (typeof CrmContractStatus)[keyof typeof CrmContractStatus];

export const CrmMeetingOutcome = {
  SCHEDULED: 'SCHEDULED',
  COMPLETED: 'COMPLETED',
  NO_SHOW: 'NO_SHOW',
  RESCHEDULED: 'RESCHEDULED',
  CANCELLED: 'CANCELLED',
} as const;

export type CrmMeetingOutcomeValue = (typeof CrmMeetingOutcome)[keyof typeof CrmMeetingOutcome];

export const CrmFileFolder = {
  CONTRACTS: 'CONTRACTS',
  BRAND_ASSETS: 'BRAND_ASSETS',
  IDENTITY: 'IDENTITY',
  PACKAGING: 'PACKAGING',
  PRINT: 'PRINT',
  BRIEFS: 'BRIEFS',
  INVOICES: 'INVOICES',
  OTHER: 'OTHER',
} as const;

export type CrmFileFolderValue = (typeof CrmFileFolder)[keyof typeof CrmFileFolder];

export const DEFAULT_PIPELINE_STAGES = [
  {
    key: 'new_lead',
    name: 'New Lead',
    probability: 10,
    sortOrder: 10,
    color: '#64748B',
    isWon: false,
    isLost: false,
  },
  {
    key: 'qualified',
    name: 'Qualified',
    probability: 25,
    sortOrder: 20,
    color: '#0EA5E9',
    isWon: false,
    isLost: false,
  },
  {
    key: 'discovery',
    name: 'Discovery',
    probability: 40,
    sortOrder: 30,
    color: '#8B5CF6',
    isWon: false,
    isLost: false,
  },
  {
    key: 'proposal',
    name: 'Proposal',
    probability: 60,
    sortOrder: 40,
    color: '#F59E0B',
    isWon: false,
    isLost: false,
  },
  {
    key: 'negotiation',
    name: 'Negotiation',
    probability: 75,
    sortOrder: 50,
    color: '#F97316',
    isWon: false,
    isLost: false,
  },
  {
    key: 'won',
    name: 'Won',
    probability: 100,
    sortOrder: 60,
    color: '#059669',
    isWon: true,
    isLost: false,
  },
  {
    key: 'lost',
    name: 'Lost',
    probability: 0,
    sortOrder: 70,
    color: '#DC2626',
    isWon: false,
    isLost: true,
  },
] as const;

export const DEFAULT_CLIENT_FOLDERS = [
  { key: 'CONTRACTS', name: 'Contracts' },
  { key: 'BRAND_ASSETS', name: 'Brand Assets' },
  { key: 'IDENTITY', name: 'Identity' },
  { key: 'PACKAGING', name: 'Packaging' },
  { key: 'PRINT', name: 'Print Files' },
  { key: 'BRIEFS', name: 'Briefs' },
  { key: 'INVOICES', name: 'Invoices' },
  { key: 'OTHER', name: 'Other' },
] as const;
