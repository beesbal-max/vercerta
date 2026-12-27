import { useQuery } from '@tanstack/react-query'
import { Navigate, useLocation } from 'react-router-dom'
import { api } from '@/lib/api'
import { hasPermission } from '@/lib/permissions'
import { Icons } from '@/components/ui'

type RoleRequirement = 'administrator' | 'manager' | 'employee' | 'readonly' | 'any' | ('administrator' | 'manager' | 'employee' | 'readonly')[]

interface ProtectedRouteProps {
  children: React.ReactNode
  requireRole?: RoleRequirement
  requirePermission?: string
}

/** Guard: checks auth + optional role. Redirects to login if unauthenticated. */
export default function ProtectedRoute({ children, requireRole = 'any', requirePermission }: ProtectedRouteProps) {
  const location = useLocation()
  const { isLoading, isError, data } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const { data } = await api.get('/api/me')
      return data
    },
    retry: 1,
    staleTime: 0,
  })

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Icons.RefreshCw size={24} className="animate-spin" />
      </div>
    )
  }
  if (isError || !data?.username) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  const isAdmin = (data.employee_id === null)
  const role = (data as any).role

  if (requireRole === 'administrator' && !isAdmin) {
    return <Navigate to="/" replace />
  }
  if (Array.isArray(requireRole)) {
    const hasRequiredRole = requireRole.some((r) => {
      if (r === 'administrator') return isAdmin
      return role === r
    })
    if (!hasRequiredRole && !isAdmin) {
      return <Navigate to="/" replace />
    }
  } else if (requireRole !== 'any' && requireRole !== 'administrator') {
    if (!isAdmin && role !== requireRole) {
      return <Navigate to="/" replace />
    }
  }

  if (requirePermission && !hasPermission(data as any, requirePermission)) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
