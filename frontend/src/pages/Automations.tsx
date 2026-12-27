import { useState } from 'react'
import {
  SectionHeader,
  Card,
  StatusIndicator,
  Button,
  Input,
  Icons,
} from '@/components/ui'
import { useAiProvider, useSetAiProvider, useHealth, useBillyStatus, useOllamaStatus, useFreeLLMAPIStatus } from '@/lib/api'

export default function Automations() {
  const { data: ai } = useAiProvider()
  const { data: health } = useHealth()
  const { data: ollama } = useOllamaStatus()
  const { data: freellmapi } = useFreeLLMAPIStatus()
  const { data: billy } = useBillyStatus()
  const setAiProvider = useSetAiProvider()

  const [provider, setProvider] = useState(ai?.active_provider ?? '')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState(ai?.model ?? '')

  const handleSet = async () => {
    try {
      await setAiProvider.mutateAsync({ provider, model: model || undefined, api_endpoint: undefined, api_key: apiKey || undefined })
    } catch {
      // backend surfaces errors
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Automations"
        description="Configure automations and workflows including AI provider integration and Billy email service status."
      />

      {/* Service status panels */}
      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-2">Billy Email Service</h3>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Icons.Mail size={16} className="text-accent-soft" />
              <span className="text-sm font-medium text-ink">Billy</span>
            </div>
            <StatusIndicator status={billy?.status === 'ok' ? 'ok' : 'error'} />
          </div>
          <p className="text-[10px] text-ink-dim mt-2">Sole email handler; accessed via Billy API.</p>
        </Card>
        <Card className="p-4">
          <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-2">AI / FreeLLMAPI</h3>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Icons.Shield size={16} className="text-accent-soft" />
              <span className="text-sm font-medium text-ink">FreeLLMAPI</span>
            </div>
            <StatusIndicator status={freellmapiStatus === 'ok' ? 'ok' : 'not-configured'} />
          </div>
          <p className="text-[10px] text-ink-dim mt-2">Not configured</p>
        </Card>
        <Card className="p-4">
          <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-2">Backend</h3>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Icons.Layout size={16} className="text-accent-soft" />
              <span className="text-sm font-medium text-ink">FastAPI</span>
            </div>
            <StatusIndicator status={health?.status === 'ok' ? 'ok' : 'error'} />
          </div>
          <p className="text-[10px] text-ink-dim mt-2">{health?.status === 'ok' ? 'Operational' : 'Unreachable'}</p>
        </Card>
      </div>

      {/* AI Provider configuration */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">AI Provider Configuration</h3>
        <p className="text-xs text-ink-soft mb-4">Stored via /api/ai/provider. Bob uses this for research matching.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-[10px] text-ink-soft uppercase tracking-wider block mb-1">Provider</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">None</option>
              <option value="ollama">Ollama</option>
              <option value="openai">OpenAI</option>
              <option disabled>FreeLLMAPI</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] text-ink-soft uppercase tracking-wider block mb-1">Model</label>
            <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. llama3" />
          </div>
          <div className="flex items-end">
            <Button variant="accent" onClick={handleSet} disabled={setAiProvider.isPending}>
              {setAiProvider.isPending ? 'Saving…' : 'Save Provider'}
            </Button>
          </div>
        </div>
        <div className="mt-3 text-xs text-ink-soft">
          {ai?.key_configured ? 'AI key configured (masked)' : 'No AI key configured; FreeLLMAPI not configured'}
        </div>
      </Card>

      {/* Workflow triggers */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Workflow Triggers</h3>
        <ul className="space-y-2 text-[10px] text-ink-soft">
          <li>New employee hired</li>
          <li>Quote received</li>
          <li>Client onboarding complete</li>
          <li>Research review submitted</li>
        </ul>
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mt-6 mb-2">Active Automations</h3>
        <ul className="space-y-2 text-[10px] text-ink-soft">
          <li>Email notification on new enquiry (via Billy)</li>
          <li>Daily summary report</li>
          <li>Research matching alerts (Bob)</li>
        </ul>
      </Card>
    </div>
  )
}
