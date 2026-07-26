import type { SortSpec } from './types';

/**
 * Single- and multi-column sorting helpers.
 */
export class BaseSorting {
  static normalizeField(sortBy: string, allowed: string[], fallback = 'createdAt'): string {
    return allowed.includes(sortBy) ? sortBy : fallback;
  }

  /** Single-column orderBy (existing Phase 2 default). */
  static build(
    sortBy: string,
    sortOrder: 'asc' | 'desc',
    allowed: string[],
    fallback = 'createdAt',
  ): Record<string, 'asc' | 'desc'> {
    const field = BaseSorting.normalizeField(sortBy, allowed, fallback);
    return { [field]: sortOrder };
  }

  /**
   * Multi-column sorting.
   * Accepts either an explicit SortSpec[] or comma-separated `sortBy` / `sortOrder`.
   */
  static buildMany(
    input: SortSpec[] | { sortBy: string; sortOrder: 'asc' | 'desc' },
    allowed: string[],
    fallback = 'createdAt',
  ): Array<Record<string, 'asc' | 'desc'>> | Record<string, 'asc' | 'desc'> {
    if (Array.isArray(input)) {
      const specs = input
        .filter((s) => allowed.includes(s.field))
        .map((s) => ({ [s.field]: s.order }));
      if (specs.length === 0) return { [fallback]: 'desc' };
      return specs.length === 1 ? specs[0]! : specs;
    }

    const fields = input.sortBy
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean);
    const orders = String(input.sortOrder)
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean) as Array<'asc' | 'desc'>;

    if (fields.length <= 1) {
      return BaseSorting.build(fields[0] ?? fallback, orders[0] ?? 'desc', allowed, fallback);
    }

    const specs: Array<Record<string, 'asc' | 'desc'>> = [];
    for (let i = 0; i < fields.length; i += 1) {
      const field = fields[i]!;
      if (!allowed.includes(field)) continue;
      const order = (orders[i] ?? orders[0] ?? 'desc') as 'asc' | 'desc';
      specs.push({ [field]: order === 'asc' ? 'asc' : 'desc' });
    }
    if (specs.length === 0) return { [fallback]: 'desc' };
    return specs.length === 1 ? specs[0]! : specs;
  }
}
