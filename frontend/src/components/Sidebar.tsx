import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Mail,
  Search,
  Users,
  UserPlus,
  Activity,
  FileText,
  ShieldCheck,
  Settings,
  Lock,
  Layout,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { useAppStore } from '@/lib/store'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string; size?: number }>
}

const DASHBOARD: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
]

const BILLY: NavItem[] = [
  { to: '/billy', label: 'Billy', icon: Mail },
]

const BOB: NavItem[] = [
  { to: '/bob', label: 'Bob', icon: Search },
]

const WORKSPACE: NavItem[] = [
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/activity', label: 'Activity', icon: Activity },
]

const SETTINGS: NavItem[] = [
  { to: '/roles', label: 'Roles & Permissions', icon: ShieldCheck },
  { to: '/secrets', label: 'Secrets & Integrations', icon: Lock },
  { to: '/automations', label: 'Automations', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/system', label: 'System Status', icon: Layout },
]

function NavGroup({ title, items, collapsed }: { title?: string; items: NavItem[]; collapsed: boolean }) {
  return (
    <div className="mb-6">
      {!collapsed && title && (
        <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-ink-dim">
          {title}
        </p>
      )}
      <nav className="space-y-1">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent/15 text-accent-soft border border-accent/25'
                  : 'text-ink-soft hover:bg-surface-2 hover:text-ink border border-transparent',
                collapsed && 'justify-center px-2',
              )
            }
          >
            <Icon size={18} className="shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

export default function Sidebar() {
  const collapsed = useAppStore((s) => s.sidebarCollapsed)

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r border-border bg-surface transition-all duration-200',
        collapsed ? 'w-[72px]' : 'w-64',
      )}
    >
      {/* Brand */}
      <div className={cn('flex items-center gap-3 px-5 h-16 border-b border-border', collapsed && 'justify-center px-2')}>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/20 border border-accent/30">
          <ShieldCheck size={20} className="text-accent-soft" />
        </div>
        {!collapsed && (
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-wide text-ink">Vercerta</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <NavGroup items={DASHBOARD} collapsed={collapsed} />
        <NavGroup items={BILLY} collapsed={collapsed} />
        <NavGroup items={BOB} collapsed={collapsed} />
        <NavGroup title="Workspace" items={WORKSPACE} collapsed={collapsed} />
        <NavGroup title="Settings" items={SETTINGS} collapsed={collapsed} />
      </div>

      {/* Footer */}
      <div className={cn('border-t border-border px-5 py-3 text-[10px] text-ink-dim', collapsed && 'text-center px-2')}>
        {collapsed ? 'v1' : 'v1.0 • Local'}
      </div>
    </aside>
  )
}
