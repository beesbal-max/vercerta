import axios, { type AxiosError, type AxiosInstance } from 'axios'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

/** Axios client pointed at the local Vite dev server. All /api/* requests are
 *  proxied by vite.config.ts to the FastAPI backend (localhost:8000) with the
 *  x-vercerta-proxy header and credentials (session cookie) included. */
export const api: AxiosInstance = axios.create({
  baseURL: '/',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  xsrfCookieName: 'vercerta_session',
  xsrfHeaderName: 'X-CSRF-Token',
})

/** CSRF token issued by /api/login or /api/me and sent on state-changing requests. */
let csrfToken: string | null = null

export function setCsrfToken(token: string | null) {
  csrfToken = token
}
export function getCsrfToken(): string | null {
  return csrfToken
}

/** Paths that are publicly accessible and must not trigger a login redirect. */
function isAuthExemptPath(path: string): boolean {
  return (
    path === '/login' ||
    path === '/forgot-password' ||
    path === '/reset-password' ||
    path.startsWith('/invite/') ||
    path.startsWith('/provider-onboarding/')
  )
}

/** Redirect to login on session expiry. One-shot guard prevents redirect loops. */
let redirectingToLogin = false
export function handleUnauthorized() {
  if (redirectingToLogin) return
  // Already on a public auth page: do not hard-redirect (would reload into a loop).
  if (isAuthExemptPath(window.location.pathname)) {
    setCsrfToken(null)
    return
  }
  redirectingToLogin = true
  if (typeof window !== 'undefined') {
    window.location.assign('/login')
  }
}

// Allow tests and callers to reset the one-shot guard after a redirect/reload.
export function resetUnauthorizedGuard(): void {
  redirectingToLogin = false
}

// Request interceptor: attach CSRF token to mutating requests.
api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase()
  if (method !== 'get' && method !== 'head' && csrfToken) {
    config.headers['x-csrf-token'] = csrfToken
  }
  return config
})

// Response interceptor: surface 401 as a login redirect.
api.interceptors.response.use(
  (res) => res,
  (err: AxiosError) => {
    if (err.response && err.response.status === 401) {
      handleUnauthorized()
    }
    return Promise.reject(err)
  },
)

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export type SessionUser = {
  username?: string
  csrf?: string
  employee_id?: number | null
}

export function useAuth() {
  return useQuery<SessionUser>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const { data } = await api.get<SessionUser>('/api/me')
      if (data.csrf) setCsrfToken(data.csrf)
      return data
    },
    retry: false,
    staleTime: 0,
  })
}

export function useLogin() {
  return useMutation<SessionUser, Error, { username: string; password: string }>({
    mutationFn: async ({ username, password }) => {
      const { data } = await api.post<SessionUser>('/api/login', { username, password })
      if (data.csrf) setCsrfToken(data.csrf)
      return data
    },
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation<{ status: string }, Error, void>({
    mutationFn: async () => {
      const { data } = await api.post<{ status: string }>('/api/logout')
      return data
    },
    onSuccess: () => {
      setCsrfToken(null)
      qc.removeQueries({ queryKey: ['auth', 'me'] })
      qc.setQueryData(['auth', 'me'], undefined)
    },
  })
}

// ---------------------------------------------------------------------------
// Ollama status
// ---------------------------------------------------------------------------

export type OllamaStatus = { status: string; message?: string; models?: number }

export function useOllamaStatus() {
  return useQuery<OllamaStatus>({
    queryKey: ['ollama', 'status'],
    queryFn: async () => {
      const { data } = await api.get<OllamaStatus>('/api/ollama-status')
      return data
    },
    retry: false,
    staleTime: 0,
  })
}

// ---------------------------------------------------------------------------
// FreeLLMAPI status
// ---------------------------------------------------------------------------

export type FreeLLMAPIStatus = { status: string; message?: string }

export function useFreeLLMAPIStatus() {
  return useQuery<FreeLLMAPIStatus>({
    queryKey: ['freellmapi', 'status'],
    queryFn: async () => {
      const { data } = await api.get<FreeLLMAPIStatus>('/api/freellmapi-status')
      return data
    },
    retry: false,
    staleTime: 0,
  })
}

// ---------------------------------------------------------------------------
// Bob status
// ---------------------------------------------------------------------------

export type BobStatus = { status: string; message?: string; research_count?: number }

export function useBobStatus() {
  return useQuery<BobStatus>({
    queryKey: ['bob', 'status'],
    queryFn: async () => {
      const { data } = await api.get<BobStatus>('/api/bob-status')
      return data
    },
    retry: false,
    staleTime: 0,
  })
}

// ---------------------------------------------------------------------------
// Overview / health
// ---------------------------------------------------------------------------

export type OverviewMetrics = {
  backend: string
  database: string
  encryption: string
  active_sessions: number
  total_audit_events: number
  events_last_24h: number
  most_recent_event: { event: string | null; ts: number | null }
  configured_secret_count: number;
}

export type Health = { status: string; message?: string }

export function useOverview() {
  return useQuery<OverviewMetrics>({
    queryKey: ['overview'],
    queryFn: async () => {
      const { data } = await api.get<OverviewMetrics>('/api/overview')
      return data
    },
  })
}

export function useHealth() {
  return useQuery<Health>({
    queryKey: ['health'],
    queryFn: async () => {
      const { data } = await api.get<Health>('/api/health')
      return data
    },
  })
}

export type SessionEntry = { reference: number; created: number; last_seen: number }

export function useSessions() {
  return useQuery<{ sessions: SessionEntry[] }>({
    queryKey: ['sessions'],
    queryFn: async () => {
      const { data } = await api.get<{ sessions: SessionEntry[] }>('/api/sessions')
      return data
    },
  })
}

// ---------------------------------------------------------------------------
// Employees
// ---------------------------------------------------------------------------

export type Employee = {
  id: number
  username: string
  full_name: string
  role: string
  is_active: boolean
  created_at: number
}

export type EmployeeCreate = {
  full_name: string
  username: string
  password: string
  role: string
}

export type EmployeeUpdate = {
  full_name?: string
  role?: string
  is_active?: boolean
  password?: string
}

export function useEmployees() {
  return useQuery<{ employees: Employee[] }>({
    queryKey: ['employees'],
    queryFn: async () => {
      const { data } = await api.get<{ employees: Employee[] }>('/api/employees')
      return data
    },
  })
}

export function useSaveEmployee() {
  const qc = useQueryClient()
  return useMutation<Employee, Error, { id?: number } & EmployeeCreate>({
    mutationFn: async ({ id, ...body }) => {
      if (id) {
        const { data } = await api.put<Employee>(`/api/employees/${id}`, body)
        return data
      }
      const { data } = await api.post<Employee>('/api/employees', body)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  })
}

export function useDeleteEmployee() {
  const qc = useQueryClient()
  return useMutation<void, Error, number>({
    mutationFn: async (id) => {
      await api.delete(`/api/employees/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  })
}

// ---------------------------------------------------------------------------
// Secrets & Integrations
// ---------------------------------------------------------------------------

export type SecretEntry = { key: string; configured: boolean }

export function useSecrets() {
  return useQuery<{ secrets: SecretEntry[] }>({
    queryKey: ['secrets'],
    queryFn: async () => {
      const { data } = await api.get<{ secrets: SecretEntry[] }>('/api/secrets')
      return data
    },
  })
}

export type SecretsDashboard = {
  emailAccounts: { total: number; configured: number; working: number; failing: number; untested: number }
  aiProviders: { total: number; configured: number; working: number; failing: number; untested: number }
  missingConfigs: string[]
}

export function useSecretsDashboard() {
  return useQuery<SecretsDashboard>({
    queryKey: ['secrets', 'dashboard'],
    queryFn: async () => {
      const { data } = await api.get<SecretsDashboard>('/api/secrets/dashboard')
      return data
    },
  })
}

export type SaveSecret = { key: string; value: string }

export function useSaveSecret() {
  const qc = useQueryClient()
  return useMutation<void, Error, SaveSecret>({
    mutationFn: async ({ key, value }) => {
      await api.post('/api/secrets', { key, value })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['secrets'] })
      qc.invalidateQueries({ queryKey: ['secrets', 'dashboard'] })
    },
  })
}

// ---------------------------------------------------------------------------
// AI provider / Automations
// ---------------------------------------------------------------------------

export type AiProvider = {
  active_provider: string | null
  key_configured: boolean
  model: string | null
}

export function useAiProvider() {
  return useQuery<AiProvider>({
    queryKey: ['ai', 'provider'],
    queryFn: async () => {
      const { data } = await api.get<AiProvider>('/api/ai/provider')
      return data
    },
  })
}

export type SetAiProvider = {
  provider: string
  model?: string
  api_endpoint?: string
  api_key?: string
}

export function useSetAiProvider() {
  const qc = useQueryClient()
  return useMutation<AiProvider, Error, SetAiProvider>({
    mutationFn: async (body) => {
      const { data } = await api.post<AiProvider>('/api/ai/provider', body)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai', 'provider'] }),
  })
}

export type BillyStatus = { status: string; message?: string }

export function useBillyStatus() {
  return useQuery<BillyStatus>({
    queryKey: ['billy', 'status'],
    queryFn: async () => {
      const { data } = await api.get<BillyStatus>('/api/billy-email-status')
      return data
    },
    retry: false,
  })
}

// ---------------------------------------------------------------------------
// Activity / audit
// ---------------------------------------------------------------------------

export type AuditEntry = { ts: number; event: string; ip: string }

export function useAudit() {
  return useQuery<{ entries: AuditEntry[] }>({
    queryKey: ['audit'],
    queryFn: async () => {
      const { data } = await api.get<{ entries: AuditEntry[] }>('/api/audit')
      return data
    },
  })
}

export function apiErrorMessage(err: unknown): string {
  if (!err) return 'An unexpected error occurred.'
  const e = err as AxiosError<{ detail?: string; message?: string }>
  if (e.response?.data?.detail) return e.response.data.detail
  if (e.response?.data?.message) return e.response.data.message
  if (e.message) return e.message
  return 'An unexpected error occurred.'
}
