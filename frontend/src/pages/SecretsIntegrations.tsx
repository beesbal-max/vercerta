import { useState } from 'react'
import {
  SectionHeader,
  Card,
  StatusIndicator,
  Button,
  Input,
  Badge,
  Icons,
} from '@/components/ui'
import { useSecrets, useSecretsDashboard, useSaveSecret, useAiProvider, useOllamaStatus, useFreeLLMAPIStatus } from '@/lib/api'

const SECRET_LABELS: Record<string, { label: string; placeholder: string; icon: React.ElementType }> = {
  gmailAddress: { label: 'Gmail Address', placeholder: 'visual@example.com', icon: Icons.Mail },
  gmailAppPassword: { label: 'Gmail App Password', placeholder: '••••••••••••••••', icon: Icons.Lock },
  aiApiKey: { label: 'AI API Key', placeholder: 'sk-… or leave blank for local Ollama', icon: Icons.Shield },
}

export default function SecretsIntegrations() {
  const { data: secrets } = useSecrets()
  const { data: dashboard } = useSecretsDashboard()
  const { data: ai } = useAiProvider()
  const { data: ollama } = useOllamaStatus()
  const { data: freellmapi } = useFreeLLMAPIStatus()
  const saveSecret = useSaveSecret()

  const [editing, setEditing] = useState<string | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})

  const secretList = secrets?.secrets ?? []

  const handleSave = async (key: string) => {
    try {
      await saveSecret.mutateAsync({ key, value: values[key] || '' })
      setEditing(null)
    } catch {
      // backend surfaces errors
    }
  }

  if (secrets === undefined) {
    return (
      <div className="p-8 text-center text-ink-dim">
        <h2 className="text-xl font-medium mb-4">Secrets & Integrations</h2>
        <p>Loading secrets…</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Secrets & Integrations"
        description="Manage encrypted secrets and integration credentials. Values are encrypted at rest; only configured status is shown."
      />

      {/* Dashboard summary cards */}
      {dashboard && (
        <div className="grid gap-3 md:grid-cols-4">
          <Card className="p-4">
            <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Email Accounts</p>
            <p className="text-2xl font-semibold text-ink">{dashboard.emailAccounts.total}</p>
            <p className="text-xs text-ink-soft">{dashboard.emailAccounts.working} working · {dashboard.emailAccounts.failing} failing</p>
          </Card>
          <Card className="p-4">
            <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">AI Providers</p>
            <p className="text-2xl font-semibold text-ink">{dashboard.aiProviders.total}</p>
            <p className="text-xs text-ink-soft">{dashboard.aiProviders.working} working · {dashboard.aiProviders.failing} failing</p>
          </Card>
          <Card className="p-4">
            <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Missing Configs</p>
            <p className="text-2xl font-semibold text-ink">{dashboard.missingConfigs.length}</p>
            <p className="text-xs text-ink-soft">Billy handles email via its API</p>
          </Card>
          <Card className="p-4">
            <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Active AI Provider</p>
            <p className="text-2xl font-semibold text-ink">Ollama</p>
            <p className="text-sm text-ink-soft">Model: qwen3.5:4b, Local machine</p>
            <p className="text-xs text-ink-soft">FreeLLMAPI: Not configured</p>
          </Card>
        </div>
      )}

      {/* Secrets */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Encrypted Secrets</h3>
        <div className="space-y-3">
          {secretList.length === 0 ? (
            <p className="text-xs text-ink-soft">No secrets configured.</p>
          ) : (
            secretList.map((s) => {
              const info = SECRET_LABELS[s.key] || { label: s.key, placeholder: '', icon: Icons.Lock }
              const isEditing = editing === s.key
              return (
                <div key={s.key} className="flex items-center gap-3 border-b border-border/60 pb-3 last:border-0 last:pb-0">
                  <div className="flex items-center gap-2">
                    <info.icon size={16} className="text-accent-soft" />
                    <span className="text-sm font-medium text-ink">{info.label}</span>
                  </div>
                  <span className="ml-auto text-[10px] font-medium">
                    <StatusIndicator status={s.configured ? 'ok' : 'error'} />
                  </span>
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={values[s.key] || ''}
                        onChange={(e) => setValues({ ...values, [s.key]: e.target.value })}
                        placeholder={info.placeholder}
                        className="w-48"
                      />
                      <Button size="sm" onClick={() => handleSave(s.key)} disabled={saveSecret.isPending}>
                        Save
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
                    </div>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => { setEditing(s.key); setValues({ ...values, [s.key]: '' }) }}>
                      {s.configured ? 'Update' : 'Set value'}
                    </Button>
                  )}
                </div>
              )
            })
          )}
        </div>
      </Card>

      {dashboard?.missingConfigs.length && (
        <Card className="p-4 bg-err/5 border border-err/20">
          <h3 className="text-xs font-semibold text-err uppercase tracking-wider mb-1">Incomplete configurations</h3>
          <ul className="text-xs text-ink-soft list-disc pl-4 space-y-1">
            {dashboard.missingConfigs.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-[10px] text-ink-dim">
        Billy remains the sole email handler; Vercerta reaches Gmail/IMAP/SMTP only through Billy's API. Bob remains an independent research application integrated through its API.
      </p>
    </div>
  )
}
