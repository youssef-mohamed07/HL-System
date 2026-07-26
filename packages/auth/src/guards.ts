/**
 * Shared contracts for permission checks (used by Nest guards & frontend gates).
 */
export function hasPermission(
  userPermissions: readonly string[],
  required: string | readonly string[],
  mode: 'all' | 'any' = 'all',
): boolean {
  const needed = Array.isArray(required) ? required : [required];
  if (needed.length === 0) return true;
  if (mode === 'any') {
    return needed.some((p) => userPermissions.includes(p));
  }
  return needed.every((p) => userPermissions.includes(p));
}

export function hasAnyPermission(
  userPermissions: readonly string[],
  required: readonly string[],
): boolean {
  return hasPermission(userPermissions, required, 'any');
}
