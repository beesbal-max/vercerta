import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLogin, useAuth } from '@/lib/api'
import { Button, Input, Card } from '@/components/ui'
import { Icons } from '@/components/ui'

export default function Login() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const login = useLogin()
  const [credentials, setCredentials] = useState({ username: '', password: '' })
  const [error, setError] = useState('')

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const response = await login.mutateAsync(credentials)
      // Seed the auth query cache with the fresh session so ProtectedRoute
      // on '/' does not read the stale 401 error cached during the /login page load.
      if (response.username) {
        qc.setQueryData(['auth', 'me'], response)
      }
      navigate('/', { replace: true })
    } catch (err) {
      setError('Invalid username or password.')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-base">
      <Card className="w-full max-w-md">
        <div className="flex flex-col items-center gap-2 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/20 border border-accent/30">
            <Icons.ShieldCheck size={22} className="text-accent-soft" />
          </div>
          <h2 className="text-lg font-bold text-ink">Vercerta</h2>
          <p className="text-sm text-ink-soft">Sign in to the dashboard</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <div className="space-y-2">
            <label className="text-[10px] text-ink-soft uppercase tracking-wider block">Username</label>
            <Input
              value={credentials.username}
              onChange={(e) => setCredentials({ ...credentials, username: e.target.value })}
              placeholder="admin"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] text-ink-soft uppercase tracking-wider block">Password</label>
            <Input
              type="password"
              value={credentials.password}
              onChange={(e) => setCredentials({ ...credentials, password: e.target.value })}
              placeholder="••••••••"
            />
          </div>
          {error && <p className="text-xs text-err">{error}</p>}
          <Button
            type="submit"
            variant="accent"
            className="w-full"
            disabled={login.isPending}
          >
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-xs text-ink-dim text-center">
          Owner account only. Credentials are validated against the backend.
        </p>
      </Card>
    </div>
  )
}