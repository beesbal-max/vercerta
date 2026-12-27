export type VercertaRole = 'administrator' | 'manager' | 'employee' | 'readonly'

export const PERMISSION_SECTIONS = [
  'overview', 'employees', 'activity', 'roles', 'secrets', 'automations', 'settings', 'system',
  'billy', 'bob',
] as const
export type PermissionSection = typeof PERMISSION_SECTIONS[number]

// Sections only an administrator may reach.
export const ADMIN_ONLY_SECTIONS = ['settings', 'automations', 'system'] as const

// Role-based default permissions: sections reachable by role membership alone.
export const ROLE_DEFAULT_PERMISSIONS: Record<VercertaRole, readonly string[]> = {
  administrator: PERMISSION_SECTIONS,
  manager: ['overview', 'employees', 'activity', 'secrets', 'settings', 'billy', 'bob'],
  employee: ['overview', 'activity', 'billy'],
  readonly: ['overview', 'activity'],
}

export type SessionUser = {
  authenticated?: boolean
  username?: string
  employee_id?: number | null
  role?: VercertaRole
  roles?: string[]
  csrf?: string
}

export function roleLabel(role?: VercertaRole | string): string {
  if (role === 'administrator') return 'Administrator'
  if (role === 'manager') return 'Manager'
  if (role === 'employee') return 'Employee'
  if (role === 'readonly') return 'Read-only'
  return role ? role.charAt(0).toUpperCase() + role.slice(1) : 'User'
}

export function hasPermission(user: SessionUser | null | undefined, section: string): boolean {
  if (!user) return false
  const roles = (user.roles ?? []) as VercertaRole[]
  if (roles.includes('administrator')) return true
  if (ADMIN_ONLY_SECTIONS.includes(section as PermissionSection)) return false
  for (const role of roles) {
    if (role in ROLE_DEFAULT_PERMISSIONS && ROLE_DEFAULT_PERMISSIONS[role as VercertaRole].includes(section)) return true
  }
  const permissions = user.permissions ?? []
  return permissions.includes(section)
}
