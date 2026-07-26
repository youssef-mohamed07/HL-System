import type { WhereInput } from './types';

/**
 * Generic filter helpers for Prisma where clauses.
 */
export class BaseFilter {
  static eq(field: string, value: unknown): WhereInput | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    return { [field]: value };
  }

  static status(status?: string): WhereInput | undefined {
    return BaseFilter.eq('status', status);
  }

  static merge(...parts: Array<WhereInput | undefined | null | false>): WhereInput {
    const and: WhereInput[] = [];
    const flat: WhereInput = {};

    for (const part of parts) {
      if (!part || Object.keys(part).length === 0) continue;
      if ('OR' in part || 'AND' in part || 'NOT' in part) {
        and.push(part);
      } else {
        Object.assign(flat, part);
      }
    }

    if (and.length === 0) return flat;
    if (Object.keys(flat).length === 0) {
      return and.length === 1 ? and[0]! : { AND: and };
    }
    return { AND: [flat, ...and] };
  }

  static fromRecord(filters?: Record<string, unknown>): WhereInput | undefined {
    if (!filters) return undefined;
    const out: WhereInput = {};
    for (const [key, value] of Object.entries(filters)) {
      if (value === undefined || value === null || value === '') continue;
      out[key] = value;
    }
    return Object.keys(out).length ? out : undefined;
  }
}
