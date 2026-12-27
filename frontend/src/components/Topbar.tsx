import { useQuery } from '@tanstack/react-query'
import { useState, useEffect } from 'react'
import { useAppStore } from '@/lib/store'
import LogoutButton from '@/components/LogoutButton'
import { api } from '@/lib/api'
import { useNavigate } from 'react-router-dom'
import {
  Menu,
  Search,
  Bell,
  User,
  Sun,
  Moon,
  Shield,
} from 'lucide-react'
import { hasPermission } from '@/lib/permissions'

type SessionUser = {
  username?: string
  email?: string
  role?: string
  roles?: string[]
  employee_id?: number | null
}

function roleLabel(role?: string): string {
  if (role === 'administrator') return 'Administrator'
  if (role === 'manager') return 'Manager'
  if (role === 'employee') return 'Employee'
  if (role === 'readonly') return 'Read-only'
  return role ? role.charAt(0).toUpperCase() + role.slice(1) : 'User'
}

function formatJohannesburgTime(): string {
  const now = new Date()
  const options: Intl.DateTimeFormatOptions = {
    timeZone: 'Africa/Johannesburg',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }
  let formatted = new Intl.DateTimeFormat('en-GB', options).format(now)
  // Remove comma, replace colon with lowercase 'h' for HHhmm format
  formatted = formatted.replace(',', '').replace(':', 'h')
  return formatted.trim()
}

export default function Topbar() {
  const { toggleSidebar, notifications } = useAppStore()
  const { data: session } = useQuery<SessionUser>({
    queryKey: ['auth', 'me'],
    queryFn: async () => (await api.get('/api/me')).data,
    retry: false,
    staleTime: 0,
  })
  const navigate = useNavigate()
  const primaryRole = session?.role

  const [currentTime, setCurrentTime] = useState<string>('')
  useEffect(() => {
    setCurrentTime(formatJohannesburgTime())
    const interval = setInterval(() => setCurrentTime(formatJohannesburgTime()), 60000)
    return () => clearInterval(interval)
  }, [])

  const getSystemStatus = (status?: string) => {
    const validStatuses = ['ok', 'warning', 'error', 'unreachable'] as const
    return validStatuses.includes(status as typeof validStatuses[number]) ? status : 'error'
  }

  const statusColor = (s: string) =>
    s === 'ok' ? 'bg-ok text-ok' : 'bg-err text-err'

  return (
    <header className="h-16 border-b border-border bg-surface flex items-center justify-between px-4 shrink-0">
      {/* Left */}
      <div className="flex items-center gap-4 shrink-0">
        <button
          onClick={toggleSidebar}
          className="rounded-md p-2 text-ink-soft hover:bg-surface-2 hover:text-ink transition-colors"
          aria-label="Toggle sidebar"
        >
          <Menu size={20} />
        </button>
        <div className="hidden md:block flex-1 max-w-md">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-dim" />
            <input
              type="text"
              placeholder="Search records, clients, providers…"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-surface-2 border border-border text-sm text-ink placeholder-ink-dim focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-3">
        {/* Live date/time display replacing System Access button */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-surface/5 text-ink text-sm">
          <span className="font-medium">{currentTime}</span>
        </div>

        <LogoutButton />

        <button className="rounded-md p-2 text-ink-soft hover:bg-surface-2 hover:text-ink transition-colors" aria-label="Theme">
          <Sun size={18} className="hidden" />
          <Moon size={18} className="block" />
        </button>

        <div className="flex items-center gap-3 pl-3 border-l border-border">
          <div className="hidden md:block text-right max-w-[16rem]">
            <p className="text-xs font-medium text-ink truncate">
              {session?.username ? `${session.username} · ${roleLabel(primaryRole)}` : 'Not signed in'}
            </p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/20 border border-accent/30 text-accent-soft">
            <User size={18} />
          </div>
        </div>
      </div>
    </header>
  )
}