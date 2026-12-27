import {
  SectionHeader,
  Card,
  Badge,
  Button,
  Icons,
} from '@/components/ui'
import { useAuth, useSessions } from '@/lib/api'
import { hasPermission } from '@/lib/permissions'

export default function RolesPermissions() {
  const { data: session } = useAuth()
  const { data: sessions } = useSessions()
  const sessionList = sessions?.sessions ?? []

  const userRoles = (session as any)?.roles ?? []
  const isAdmin = session?.employee_id === null

  const roleDefinitions = [
    { role: 'Administrator', key: 'administrator', desc: 'Full access: users, roles, settings, system health, all integrations.' },
    { role: 'Manager', key: 'manager', desc: 'Operational access: employees, activity, secrets, settings, Billy, Bob.' },
    { role: 'Employee', key: 'employee', desc: 'Base access: overview and activity.' },
    { role: 'Read-only', key: 'readonly', desc: 'View-only access to overview and activity.' },
  ]

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Roles & Permissions"
        description="Manage roles and their associated permissions for the Vercerta system."
      />

      {/* Role definitions */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Role Definitions</h3>
        <div className="space-y-3">
          {roleDefinitions.map((r) => (
            <div key={r.key} className="flex items-start gap-3">
              <div className="flex items-center gap-2 rounded border px-2.5 py-0.5 text-[10px] font-medium text-ink-soft border-border bg-surface">
                <Badge>{r.role}</Badge>
              </div>
              <p className="text-sm text-ink-soft">{r.desc}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Active sessions */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Active Sessions</h3>
        <p className="text-xs text-ink-soft mb-3">
          {sessionList.length} active session(s). Session counts reflect active sessions only.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">Reference</th>
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">Created</th>
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">Last Seen</th>
              </tr>
            </thead>
            <tbody>
              {sessionList.map((s) => (
                <tr key={s.reference} className="border-b border-border/50 hover:bg-surface/30">
                  <td className="p-3 text-ink-soft">#{s.reference}</td>
                  <td className="p-3 text-ink-soft">{new Date(s.created * 1000).toLocaleString()}</td>
                  <td className="p-3 text-ink-soft">{new Date(s.last_seen * 1000).toLocaleString()}</td>
                </tr>
              ))}
              {sessionList.length === 0 && (
                <tr>
                  <td colSpan={3} className="p-4 text-center text-ink-dim">No active sessions.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Your role</p>
          <p className="text-lg font-semibold text-ink">
            {isAdmin ? 'Administrator' : userRoles[0] ?? 'Employee'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Active sessions</p>
          <p className="text-lg font-semibold text-ink">{sessionList.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Permission model</p>
          <p className="text-sm text-ink-soft">Role-based + section permissions</p>
        </Card>
      </div>

      <p className="text-[10px] text-ink-dim">
        Administrator account (id=1) is preserved by the backend and cannot be removed from this UI.
      </p>
    </div>
  )
}
