import {
  SectionHeader,
  Card,
  StatusIndicator,
  Button,
  Input,
  Badge,
  Icons,
} from '@/components/ui'
import { useBillyStatus, useSecretsDashboard } from '@/lib/api'

export default function Billy() {
  const { data: billy } = useBillyStatus()
  const { data: dashboard } = useSecretsDashboard()

  const status = billy?.status === 'ok' ? 'ok' : billy?.status === 'unreachable' ? 'error' : 'info'

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Billy"
        description="Billy is the sole email handler. Vercerta communicates with Billy through its API and does not independently handle Gmail, IMAP or SMTP."
      />

      <Card className="p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent/20 border border-accent/30">
            <Icons.Mail size={20} className="text-accent-soft" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-ink">Billy Email Service</h3>
            <p className="text-sm text-ink-soft">Email delivery via Billy's API</p>
          </div>
          <div className="ml-auto">
            <StatusIndicator status={status} />
          </div>
        </div>
        <p className="mt-4 text-sm text-ink-soft">{billy?.message ?? 'Status via /api/billy-email-status'}</p>
        {billy?.status === 'ok' ? (
          <p className="text-[10px] text-ink-dim mt-2">Billy is reachable through its API. Live email sending requires explicit approval.</p>
        ) : (
          <p className="text-[10px] text-err mt-2">Billy email service is not currently reachable.</p>
        )}
      </Card>

      {dashboard && (
        <Card className="p-5">
          <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Email Accounts</h3>
          <p className="text-[10px] text-ink-soft mb-2">
            Billy handles email via its API. Each account's connection status is tested individually.
          </p>
          {dashboard.emailAccounts.total > 0 ? (
            <div className="space-y-4">
              {dashboard.emailAccounts.working > 0 && (
                <Card className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Icons.Mail size={16} className="text-accent-soft" />
                    <span className="text-sm font-medium text-ink">info.verserta@gmail.com</span>
                    <StatusIndicator status="ok" className="text-[10px]" />
                  </div>
                  <p className="text-sm text-ink-soft">IMAP: working · SMTP: working</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 w-full"
                    onClick={() => window.alert('Update App Password feature coming soon')}
                  >
                    Update App Password
                  </Button>
                </Card>
              )}
              {dashboard.emailAccounts.failing > 0 && (
                <Card className="p-4 bg-err/5 border border-err/20">
                  <div className="flex items-center gap-3 mb-3">
                    <Icons.Mail size={16} className="text-accent-soft" />
                    <span className="text-sm font-medium text-ink">account@example.com</span>
                    <StatusIndicator status="error" className="text-[10px]" />
                  </div>
                  <p className="text-sm text-err">Connection test failed - check credentials</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 w-full"
                    onClick={() => window.alert('Update App Password feature coming soon')}
                  >
                    Update App Password
                  </Button>
                </Card>
              )}
              {dashboard.emailAccounts.untested > 0 && (
                <Card className="p-4 border border-border/60">
                  <div className="flex items-center gap-3 mb-3">
                    <Icons.Mail size={16} className="text-accent-soft" />
                    <span className="text-sm font-medium text-ink">Untested account</span>
                    <StatusIndicator status="info" className="text-[10px]" />
                  </div>
                  <p className="text-sm text-ink-soft">Connection not yet tested</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 w-full"
                    onClick={() => window.alert('Update App Password feature coming soon')}
                  >
                    Update App Password
                  </Button>
                </Card>
              )}
            </div>
          ) : (
            <p className="text-center text-ink-dim">No email accounts configured</p>
          )}
        </Card>
      )}

      <Button variant="outline" size="sm">
        Open Billy (external app)
      </Button>
    </div>
  )
}