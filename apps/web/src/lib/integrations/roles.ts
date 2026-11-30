export const INTEGRATION_ROLES = ['owner', 'admin'] as const;

export function canManageIntegrations(
  role: string | null | undefined
): boolean {
  return (
    role === INTEGRATION_ROLES[0] ||
    role === INTEGRATION_ROLES[1]
  );
}
