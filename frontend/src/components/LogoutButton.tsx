import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Button } from '@/components/ui'

/** Visible authenticated-Admin sign out. `/api/auth/logout`, clear client auth, `/login`. Only on success. */
export default function LogoutButton() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { isLoading, isError } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => { const { data } = await api.get('/api/me'); return data },
    retry: false,
    staleTime: 0,
  })

  if (isLoading || isError) return null

  async function onLogout() {
    try {
      await api.post('/api/logout')
      qc.removeQueries({ queryKey: ['auth', 'me'] })
      qc.setQueryData(['auth', 'me'], undefined)
      navigate('/login', { replace: true })
    } catch {
      // on successful logout only; no redirect/clear on failure
    }
  }

  return <Button variant="outline" size="sm" onClick={onLogout} aria-label="Sign out">Sign out</Button>
}
