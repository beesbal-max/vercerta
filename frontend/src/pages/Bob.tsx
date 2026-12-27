import {
  SectionHeader,
  Card,
  StatusIndicator,
  Button,
  Icons,
} from '@/components/ui'
import { useAiProvider, useBobStatus } from '@/lib/api'

export default function Bob() {
  const { data: ai } = useAiProvider()
  const { data: bob } = useBobStatus()

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Bob"
        description="Bob is an independent research and lead-management application integrated through its API."
      />

      <Card className="p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent/20 border border-accent/30">
            <Icons.Search size={20} className="text-accent-soft" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-ink">Bob Research Application</h3>
            <p className="text-sm text-ink-soft">Independent research app; integrated through its API</p>
          </div>
          <div className="ml-auto">
            <StatusIndicator status={bob?.status === 'ok' ? 'ok' : 'unavailable'} />
          </div>
        </div>
        <p className="mt-4 text-sm text-ink-soft">
          Bob is independent of Vercerta and communicates through its own API. Live research execution requires explicit approval.
        </p>
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-ink">Service availability</span>
            <span className="text-sm text-ink-soft">{bob?.status ?? 'unavailable'}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-ink">Research entries</span>
            <span className="text-sm text-ink-soft">{bob?.research_count ?? 0}</span>
          </div>
        </div>
      </Card>

      <Button variant="outline" size="sm">
        Open Bob (external app)
      </Button>
    </div>
  )
}
