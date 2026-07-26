import type { Prisma } from '@hl/database';

/** Minimal Prisma model delegate used by BaseCrudRepository. */
export interface CrudDelegate {
  findMany: (args: Record<string, unknown>) => Promise<unknown[]>;
  findFirst: (args: Record<string, unknown>) => Promise<unknown | null>;
  create: (args: Record<string, unknown>) => Promise<unknown>;
  update: (args: Record<string, unknown>) => Promise<unknown>;
  updateMany: (args: Record<string, unknown>) => Promise<{ count: number }>;
  deleteMany: (args: Record<string, unknown>) => Promise<{ count: number }>;
  count: (args: Record<string, unknown>) => Promise<number>;
}

export type CrudTx = Prisma.TransactionClient;

export interface ListQueryInput {
  page: number;
  limit: number;
  search?: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  status?: string;
  /** Cursor id for cursor-based pagination. */
  cursor?: string;
  /** When true, list soft-deleted rows only (trash). */
  deletedOnly?: boolean;
}

export interface SortSpec {
  field: string;
  order: 'asc' | 'desc';
}

export type WhereInput = Record<string, unknown>;
