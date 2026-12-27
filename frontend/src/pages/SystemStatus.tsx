import {
  SectionHeader,
  Card,
  StatusIndicator,
  Icons,
} from '@/components/ui'
import { useHealth, useSessions, useOverview, useOllamaStatus, useFreeLLMAPIStatus } from '@/lib/api'

export default function SystemStatus() {
  const { data: health } = useHealth()
  const { data: sessions } = useSessions()
  const { data: overview } = useOverview()
  const { data: ollama } = useOllamaStatus()
  const { data: freellmapi } = useFreeLLMAPIStatus()

  const sessionList = sessions?.sessions ?? []
  const overall = overview
    ? overview.backend === 'online' && overview.database === 'healthy'
      ? 'ok'
      : 'warning'
    : 'loading'

  return (
    <div className="space-y-6">
      <SectionHeader
        title="System Status"
        description="Live system health checks and session information from the backend."
      />

      {/* Health checks */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Health Checks</h3>
        <div className="space-y-3">
          {[
            { key: 'backend', label: 'Backend (FastAPI)', status: health?.status ?? 'error' },
            { key: 'database', label: 'Database (SQLite)', status: overview?.database === 'healthy' ? 'ok' : 'error' },
            { key: 'encryption', label: 'Encryption', status: overview?.encryption === 'configured' ? 'ok' : 'error' },
            { key: 'ai', label: 'AI Provider', status: freellmapiStatus === 'ok' ? 'ok' : 'not-configured' },
          ].map((check) => (
            <div key={check.key} className="flex items-center justify-between">
              <span className="text-sm text-ink">{check.label}</span>
              <StatusIndicator status={check.status} />
            </div>
          ))}
        </div>
      </Card>

      {/* Overall status */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Overall Status</h3>
        <div className="flex items-center gap-3">
          <StatusIndicator status={overall} />
          <span className="text-sm font-medium text-ink">
            {overall === 'ok' ? 'Operational' : overall === 'warning' ? 'Degraded' : 'Down'}
          </span>
        </div>
        <p className="text-[10px] text-ink-dim mt-2">
          {overview?.backend} · {overview?.database} · {overview?.encryption}
        </p>
      </Card>

      {/* Sessions */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Active Sessions</h3>
        <p className="text-xs text-ink-soft mb-3">
          {sessionList.length} active session(s). Sessions reflect the backend's session store.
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
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Active Sessions</p>
          <p className="text-2xl font-semibold text-ink">{overview?.active_sessions ?? sessionList.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Audit Events (24h)</p>
          <p className="text-2xl font-semibold text-ink">{overview?.events_last_24h ?? 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Total Audit Events</p>
          <p className="text-2xl font-semibold text-ink">{overview?.total_audit_events ?? 0}</p>
        </Card>
      </div>
    </div>
  )
}
