import type { RoleAudienceValue, RoleScopeValue } from '@hl/auth';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface AuthSessionResult {
  tokens: AuthTokens;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    tenantId: string | null;
    tenantSlug: string | null;
    roleScope: RoleScopeValue;
    audience: RoleAudienceValue;
    roles: string[];
    permissions: string[];
  };
}
