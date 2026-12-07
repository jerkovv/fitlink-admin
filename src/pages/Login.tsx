import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { LogoCeo } from '@/components/Logo'

export default function Login() {
  const { session, isAdmin, loading } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Vec prijavljen admin -> pravo na dashboard.
  if (!loading && session && isAdmin) return <Navigate to="/" replace />

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const { error: signErr } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (signErr) {
      setError('Pogrešan email ili šifra.')
      setSubmitting(false)
      return
    }

    // Samo admin sme u panel. Proveri is_admin(); obicnog korisnika odmah odjavi.
    const { data: adminOk, error: rpcErr } = await supabase.rpc('is_admin')
    if (rpcErr || adminOk !== true) {
      await supabase.auth.signOut()
      setError('Nemaš admin pristup.')
      setSubmitting(false)
      return
    }

    navigate('/', { replace: true })
  }

  return (
    // Mesto za iseckan ekran i traku telefona; min-h-[100dvh] da tastatura ne pomera formu van ekrana.
    <div className="flex min-h-[100dvh] items-center justify-center pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-2">
              <LogoCeo className="h-8 w-auto text-foreground" />
              <span className="rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-foreground">Admin</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">Prijava za administratore</p>
          </div>
        </div>

        <Card>
          <CardContent className="p-5 sm:p-6">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-sm font-medium text-foreground">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@fitlink.rs"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="password" className="text-sm font-medium text-foreground">
                  Šifra
                </label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Unesi šifru"
                />
              </div>

              {error && (
                <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Prijavi se
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Pristup samo za ovlašćene administratore.
        </p>
      </div>
    </div>
  )
}
