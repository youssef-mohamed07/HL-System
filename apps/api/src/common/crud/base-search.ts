import type { WhereInput } from './types';

/**
 * Builds Prisma-compatible case-insensitive search clauses.
 * Supports dotted relation paths (e.g. `user.firstName`).
 */
export class BaseSearch {
  static contains(fieldPath: string, search: string): WhereInput {
    const parts = fieldPath.split('.').filter(Boolean);
    let node: WhereInput = { contains: search, mode: 'insensitive' };
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      node = { [parts[i]!]: node };
    }
    return node;
  }

  static or(fields: string[], search?: string): WhereInput | undefined {
    const term = search?.trim();
    if (!term || fields.length === 0) return undefined;
    if (fields.length === 1) {
      return BaseSearch.contains(fields[0]!, term);
    }
    return { OR: fields.map((field) => BaseSearch.contains(field, term)) };
  }
}
