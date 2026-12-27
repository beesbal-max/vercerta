import {
  SectionHeader,
  Card,
  Button,
  Input,
  Icons,
} from '@/components/ui'

export default function Settings() {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings"
        description="Application configuration and administrative preferences."
      />

      {/* Appearance */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Appearance</h3>
        <div className="grid grid-cols-1 gap-3">
          <label className="flex items-center gap-2 cursor-pointer text-sm text-ink-soft">
            <input
              type="radio"
              name="theme"
              className="rounded bg-surface-2 w-4 h-4 text-accent focus:ring-2"
              defaultChecked
            />
            Light
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-ink-soft">
            <input
              type="radio"
              name="theme"
              className="rounded bg-surface-2 w-4 h-4 text-accent focus:ring-2"
            />
            Dark
          </label>
        </div>
      </Card>

      {/* Notifications */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Notifications</h3>
        <div className="grid grid-cols-1 gap-3">
          <label className="flex items-center gap-2 cursor-pointer text-sm text-ink-soft">
            <input
              type="checkbox"
              className="rounded bg-surface-2 w-4 h-4 text-accent focus:ring-2"
              defaultChecked
            />
            Email alerts
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-ink-soft">
            <input
              type="checkbox"
              className="rounded bg-surface-2 w-4 h-4 text-accent focus:ring-2"
              defaultChecked
            />
            In-app notifications
          </label>
        </div>
      </Card>

      {/* Security */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">Security</h3>
        <p className="text-sm text-ink-soft mb-3">
          Manage administrator access and authentication preferences. The Owner account (id=1) and its
          Argon2 password hash are preserved by the backend and are not changed here.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input placeholder="Current password" type="password" />
          <Input placeholder="New password" type="password" />
        </div>
        <Button variant="outline" size="sm">
          Update password
        </Button>
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Theme</p>
          <p className="text-lg font-semibold text-ink">Dark</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Owner account</p>
          <p className="text-lg font-semibold text-ink">Preserved</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] text-ink-soft uppercase tracking-wider mb-1">Architecture</p>
          <p className="text-xs text-ink-soft leading-relaxed">FastAPI · SQLite · Vite (5198)</p>
        </Card>
      </div>
    </div>
  )
}
