import { ConflictException } from '@nestjs/common';
import { ErrorCodes } from '@hl/shared';

/**
 * Shared validation / Prisma error mapping for CRUD services.
 */
export class BaseValidation {
  static isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: string }).code === 'P2002'
    );
  }

  static throwConflict(message: string): never {
    throw new ConflictException({ code: ErrorCodes.CONFLICT, message });
  }

  /**
   * Re-throws Prisma unique violations as ConflictException; otherwise rethrows.
   */
  static rethrowUnique(error: unknown, message: string): never {
    if (BaseValidation.isUniqueViolation(error)) {
      BaseValidation.throwConflict(message);
    }
    throw error;
  }

  static async withUniqueConflict<T>(work: () => Promise<T>, conflictMessage: string): Promise<T> {
    try {
      return await work();
    } catch (error) {
      BaseValidation.rethrowUnique(error, conflictMessage);
    }
  }
}
