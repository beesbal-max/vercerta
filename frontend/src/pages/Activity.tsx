import {
  SectionHeader,
  Card,
  Icons,
} from '@/components/ui'
import { useAudit } from '@/lib/api'

export default function Activity() {
  const { data, isPending } = useAudit()
  const entries = data?.entries ?? []

  if (isPending && !data) {
    return (
      <div className="p-8 text-center text-ink-dim">
        <h2 className="text-xl font-medium mb-4">Employee Activity</h2>
        <p>Loading activity audit trail…</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Activity"
        description="View and filter the employee activity audit trail."
      />

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">Time</th>
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">Event</th>
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">IP</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, i) => (
                <tr key={i} className="border-b border-border/50 hover:bg-surface/30">
                  <td className="p-3 text-ink-soft">
                    {new Date(entry.ts * 1000).toLocaleString()}
                  </td>
                  <td className="p-3 text-ink">{entry.event}</td>
                  <td className="p-3 text-ink-soft">{entry.ip}</td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={3} className="p-4 text-center text-ink-dim">No recent activity.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Total events</p>
          <p className="text-2xl font-semibold text-ink">{entries.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Most recent</p>
          <p className="text-2xl font-semibold text-ink">
            {entries.length ? entries[0].event : '—'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Source</p>
          <p className="text-2xl font-semibold text-ink">Backend audit log</p>
        </Card>
      </div>
    </div>
  )
}
