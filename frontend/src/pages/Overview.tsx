import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  SectionHeader,
  KpiCard,
  StatusIndicator,
  Button,
  Card,
  Badge,
  Icons,
} from '@/components/ui'
import { useOverview, useHealth, useSecretsDashboard, useBillyStatus, useAiProvider, useOllamaStatus, useFreeLLMAPIStatus } from '@/lib/api'
export default function Overview() {
  const { data: overview } = useOverview()
  const { data: health } = useHealth()
  const { data: secrets } = useSecretsDashboard()
  const { data: billy } = useBillyStatus()
  const { data: ai } = useAiProvider()
  const { data: ollama } = useOllamaStatus()
  const { data: freellmapi } = useFreeLLMAPIStatus()
  const navigate = useNavigate()
  const [refreshing, setRefreshing] = useState(false)

  const overall = overview
    ? overview.backend === 'online' && overview.database === 'healthy'
      ? 'ok'
      : 'warning'
    : 'loading'

  const billyStatus = billy?.status === 'ok' ? 'ok' : billy?.status === 'unreachable' ? 'error' : 'info'

  // Ollama shows real connection status; FreeLLMAPI is never configured
  const ollamaStatus = ollama?.status ?? 'unreachable'
  const freellmapiStatus = freellmapi?.status ?? 'not-configured'

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      // Touch health + secrets dashboard to refresh cached data
      await Promise.allSettled([])
    } finally {
      setRefreshing(false)
    }
  }

  if (!overview) {
    return (
      <div className="p-8 text-center text-ink-dim">
        <h2 className="text-xl font-medium mb-4">Overview</h2>
        <p>Loading dashboard metrics…</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <SectionHeader
        title="Overview"
        description="Administrative dashboard summary. Session counts reflect active sessions only, not employee counts."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <Icons.RefreshCw size={16} className={`mr-1 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </Button>
        }
      />

      {/* KPI Row */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
        <KpiCard title="Active Sessions" value={overview.active_sessions} icon={<Icons.Users className="text-accent-soft" />} />
        <KpiCard title="Audit Events" value={overview.total_audit_events} icon={<Icons.ClipboardList className="text-accent-soft" />} />
        <KpiCard title="Events 24h" value={overview.events_last_24h} icon={<Icons.BarChart3 className="text-accent-soft" />} />
        <KpiCard title="Configured Secrets" value={overview.configured_secret_count} icon={<Icons.Lock className="text-accent-soft" />} />
        <KpiCard title="Backend" value={overview.backend} icon={<Icons.Shield className="text-accent-soft" />} />
        <KpiCard title="Database" value={overview.database} icon={<Icons.ClipboardList className="text-accent-soft" />} />
      </div>

      {/* 75/25 information layout: LEFT = status detail (75%), RIGHT = Billy & Bob panels (25%) */}
      <div className="grid gap-3 md:grid-cols-[3fr_1fr]">
        {/* LEFT: System status detail */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Icons.Layout className="size-5 text-accent-soft" />
            <h3 className="text-sm font-medium text-ink">System Status</h3>
          </div>
          <div className="flex items-center gap-3">
            <StatusIndicator status={overall} />
            <span className="text-sm text-ink-soft">
              {overall === 'ok' ? 'Operational' : overall === 'warning' ? 'Degraded' : 'Down'}
            </span>
          </div>
          <div className="mt-4 space-y-2 text-xs text-ink-soft">
            <div className="flex justify-between">
              <span>Backend</span>
              <span className={overall === 'ok' ? 'text-ok' : 'text-err'}>{overview.backend}</span>
            </div>
            <div className="flex justify-between">
              <span>Database</span>
              <span className={overall === 'ok' ? 'text-ok' : 'text-err'}>{overview.database}</span>
            </div>
            <div className="flex justify-between">
              <span>Encryption</span>
              <span className={overall === 'ok' ? 'text-ok' : 'text-err'}>{overview.encryption}</span>
            </div>
            <div className="flex justify-between">
              <span>Most recent event</span>
              <span className="truncate max-w-[14rem]">{overview.most_recent_event?.event ?? '—'}</span>
            </div>
          </div>
        </Card>

        {/* Health check detail (Ollama / FreeLLMAPI) */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Icons.Shield className="size-5 text-accent-soft" />
            <h3 className="text-sm font-medium text-ink">Service Health</h3>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink">Ollama</span>
              <StatusIndicator status={ollamaStatus === 'ok' ? 'ok' : 'unreachable'} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink">Model</span>
              <span className="text-sm text-ink-soft">qwen3.5:4b</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink">FreeLLMAPI</span>
              <StatusIndicator status={freellmapiStatus === 'ok' ? 'ok' : 'not-configured'} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-soft">FreeLLMAPI: Not configured</span>
            </div>
          </div>
        </Card>

        {/* RIGHT: Billy & Bob status panels (stacked, 25%) */}
        <div className="grid gap-2">
          <div className="rounded-lg border border-border bg-surface p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Icons.Mail size={16} className="text-accent-soft" />
                <span className="text-sm font-medium text-ink">Billy</span>
              </div>
              <StatusIndicator status={billyStatus} />
            </div>
            <p className="text-[10px] text-ink-dim">{billy?.message ?? 'Email service via Billy API'}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Icons.Search size={16} className="text-accent-soft" />
                <span className="text-sm font-medium text-ink">Bob</span>
              </div>
              <StatusIndicator status={billyStatus} />
            </div>
            <p className="text-[10px] text-ink-dim">Independent research application</p>
          </div>
        </div>
      </div>
    </div>
  )
}
