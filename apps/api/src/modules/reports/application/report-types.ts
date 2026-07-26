export const REPORT_TYPES = [
  {
    key: 'CLIENT_WEEKLY',
    label: 'Client weekly',
    description: 'Delivery snapshot for a client account',
    clientScoped: true,
    staffOnly: false,
  },
  {
    key: 'DELIVERY_PERFORMANCE',
    label: 'Delivery performance',
    description: 'Approvals waiting, overdue tasks, ticket load',
    clientScoped: true,
    staffOnly: false,
  },
  {
    key: 'INTERNAL_WORKLOAD',
    label: 'Internal workload',
    description: 'Time logged by teammate',
    clientScoped: false,
    staffOnly: true,
  },
  {
    key: 'FINANCE_SNAPSHOT',
    label: 'Finance snapshot',
    description: 'Invoice AR / paid totals',
    clientScoped: true,
    staffOnly: true,
  },
] as const;

export type ReportTypeKey = (typeof REPORT_TYPES)[number]['key'];

export const CADENCE_PRESETS = [
  { key: 'daily', label: 'Daily', cron: '0 9 * * *' },
  { key: 'weekly', label: 'Weekly (Mon 09:00)', cron: '0 9 * * 1' },
  { key: 'monthly', label: 'Monthly (1st 09:00)', cron: '0 9 1 * *' },
] as const;

export type CadenceKey = (typeof CADENCE_PRESETS)[number]['key'];

export function cronForCadence(cadence: CadenceKey | string): string {
  const found = CADENCE_PRESETS.find((c) => c.key === cadence);
  return found?.cron ?? '0 9 * * 1';
}

export function cadenceForCron(cron: string): CadenceKey | 'custom' {
  const found = CADENCE_PRESETS.find((c) => c.cron === cron);
  return found?.key ?? 'custom';
}

export function isReportType(value: string): value is ReportTypeKey {
  return REPORT_TYPES.some((t) => t.key === value);
}
