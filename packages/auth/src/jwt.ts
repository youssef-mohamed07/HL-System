import { z } from 'zod';
import { RoleAudience, RoleScope } from './roles';

export const JwtPayloadSchema = z.object({
  sub: z.string().uuid(),
  tenantId: z.string().uuid().optional().nullable(),
  roleScope: z.enum([RoleScope.PLATFORM, RoleScope.TENANT]),
  audience: z.enum([RoleAudience.INTERNAL, RoleAudience.CLIENT]).default(RoleAudience.INTERNAL),
  email: z.string().email().optional().default('platform@local.invalid'),
  permissions: z.array(z.string()),
  roles: z.array(z.string()).optional().default([]),
  sessionId: z.string().uuid(),
  membershipId: z.string().uuid().optional().nullable(),
});

export type JwtPayload = z.infer<typeof JwtPayloadSchema>;

export interface AuthenticatedUser {
  id: string;
  email: string;
  tenantId: string | null;
  roleScope: (typeof RoleScope)[keyof typeof RoleScope];
  audience: (typeof RoleAudience)[keyof typeof RoleAudience];
  permissions: string[];
  roles: string[];
  sessionId: string;
  membershipId: string | null;
  isPlatformAdmin: boolean;
}
