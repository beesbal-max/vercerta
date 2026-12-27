import { cn } from '@/lib/cn'
import type { ReactNode } from 'react'
import {
  Badge as BadgeIcon,
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  Users,
  ClipboardList,
  BarChart3,
  RefreshCw,
  Inbox,
  FileText,
  BellRing,
  Send,
  Lock,
  Shield,
  Settings,
  LayoutDashboard,
  Search,
  UserPlus,
  Building2,
  CalendarCheck,
  GraduationCap,
  ScrollText,
  ShieldCheck,
  Activity,
  Layout,
} from 'lucide-react'

// ---------- Button ----------
export function Button({
  className,
  children,
  variant = 'default',
  size = 'md',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'outline' | 'ghost' | 'accent'
  size?: 'sm' | 'md' | 'lg'
}) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none'
  const variants: Record<string, string> = {
    default: 'border-surface-3 bg-surface-3 text-ink hover:bg-surface-2',
    outline: 'border-border text-ink hover:bg-surface-2',
    ghost: 'text-ink-soft hover:bg-surface-2 hover:text-ink',
    accent: 'border-transparent bg-accent text-white hover:bg-accent-soft',
  }
  const sizes: Record<string, string> = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  }
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} disabled={disabled} {...props}>
      {children}
    </button>
  )
}

// ---------- Card ----------
interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  header?: ReactNode
  footer?: ReactNode
}
export function Card({ children, className, header, footer, ...props }: CardProps) {
  return (
    <div className={cn('rounded-xl border border-border bg-surface p-5 shadow-sm', className)} {...props}>
      {header && <div className="mb-4">{header}</div>}
      {children}
      {footer && <div className="mt-4 flex items-center gap-2">{footer}</div>}
    </div>
  )
}

// ---------- KpiCard ----------
export function KpiCard({
  title,
  value,
  change,
  changeType = 'neutral',
  icon,
  className,
  onClick,
}: {
  title: string
  value: string | number
  change?: string
  changeType?: 'positive' | 'negative' | 'neutral' | 'warning'
  icon?: ReactNode
  className?: string
  onClick?: () => void
}) {
  const changeColor =
    changeType === 'positive'
      ? 'text-ok'
      : changeType === 'negative'
        ? 'text-err'
        : changeType === 'warning'
          ? 'text-warn'
          : 'text-ink-dim'

  return (
    <Card className={cn(className, onClick ? 'cursor-pointer hover:border-accent/40 transition-colors' : undefined)} onClick={onClick}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-ink-dim uppercase tracking-wider">{title}</p>
          {icon && <div className="p-1.5 rounded bg-surface-2 border border-border text-ink-soft">{icon}</div>}
        </div>
        <p className="text-2xl font-semibold text-ink">{String(value)}</p>
        {change && (
          <p className={`text-xs font-medium flex items-center gap-1 ${changeColor}`}>
            {change}
          </p>
        )}
      </div>
    </Card>
  )
}

// ---------- StatusIndicator ----------
export function StatusIndicator({ status, className }: { status: string; className?: string }) {
  const colors: Record<string, string> = {
    ok: 'bg-ok/20 text-ok border border-ok/30',
    warning: 'bg-warn/20 text-warn border border-warn/30',
    error: 'bg-err/20 text-err border border-err/30',
    unreachable: 'bg-err/20 text-err border border-err/30',
    info: 'bg-info/20 text-info border border-info/30',
    off: 'bg-ink-dim/20 text-ink-dim border border-ink-dim/30',
  }
  const normalizedStatus = typeof status === 'string' && status.length > 0 ? status : 'error'
  const displayName = normalizedStatus.charAt(0).toUpperCase() + normalizedStatus.slice(1)
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium', colors[normalizedStatus] ?? colors.info, className)}>
      <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
      {displayName}
    </span>
  )
}

// ---------- Badge ----------
export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-ink-soft', className)}>
      {children}
    </span>
  )
}

// ---------- SectionHeader ----------
export function SectionHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
      <div>
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {description && <p className="text-sm text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}

// ---------- EmptyState ----------
export function EmptyState({ title, description, icon }: { title: string; description?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <div className="p-3 rounded-full bg-surface-2 border border-border text-ink-soft">{icon}</div>
      <h3 className="text-base font-medium text-ink">{title}</h3>
      {description && <p className="text-sm text-ink-soft max-w-xs">{description}</p>}
    </div>
  )
}

// ---------- Input ----------
export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { className?: string }) {
  return (
    <input
      className={cn(
        'w-full px-3 py-2 border border-border rounded-lg bg-surface text-ink placeholder-ink-dim focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50 transition-colors',
        className
      )}
      {...props}
    />
  )
}

// ---------- Icon helpers ----------
export const Icons = {
  Badge: BadgeIcon,
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  Users,
  ClipboardList,
  BarChart3,
  RefreshCw,
  Inbox,
  FileText,
  BellRing,
  Send,
  Lock,
  Shield,
  Settings,
  LayoutDashboard,
  Search,
  UserPlus,
  Building2,
  CalendarCheck,
  GraduationCap,
  ScrollText,
  ShieldCheck,
  Activity,
  Layout,
}
