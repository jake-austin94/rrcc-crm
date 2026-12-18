'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient, BASE } from '@/lib/supabase'

export default function LoginPage() {
  const [useLink, setUseLink] = useState(false)
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [pwError, setPwError] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const [email, setEmail] = useState('roofandrendercleaningco@gmail.com')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const supabase = createClient()

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault()
    setSigningIn(true)
    setPwError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setPwError(error.message)
      setSigningIn(false)
    } else {
      router.replace('/')
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}${BASE}/auth/callback/`, shouldCreateUser: false },
    })
    if (error) {
      setError(error.message)
    } else {
      setSent(true)
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-brand-light flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-brand-dark flex items-center justify-center
                          text-white text-lg font-bold mx-auto mb-4">
            R&R
          </div>
          <h1 className="text-xl font-semibold text-brand-dark">R&R CRM</h1>
          <p className="text-sm text-brand-mid mt-1">Roof &amp; Render Cleaning Co.</p>
        </div>

        <div className="card p-6">
          {sent ? (
            <div className="text-center py-4">
              <div className="text-4xl mb-3">📬</div>
              <h2 className="text-base font-semibold mb-2">Check your email</h2>
              <p className="text-sm text-brand-mid">
                We sent a magic link to <strong>{email}</strong>.<br />
                Click it to sign in — no password needed.
              </p>
              <button
                onClick={() => setSent(false)}
                className="mt-4 text-xs text-teal hover:underline"
              >
                Use a different email
              </button>
            </div>
          ) : !useLink ? (
            <form onSubmit={handlePassword}>
              <div className="field">
                <label htmlFor="email">Email address</label>
                <input id="email" name="email" type="email" autoComplete="username" required
                  value={email} onChange={e => setEmail(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input id="password" name="password" type="password" autoComplete="current-password" required
                  value={password} onChange={e => setPassword(e.target.value)} />
              </div>
              {pwError && (
                <p className="text-xs text-red-600 mb-3 bg-red-50 px-3 py-2 rounded-lg">{pwError}</p>
              )}
              <button type="submit" disabled={signingIn} className="btn btn-primary btn-lg w-full justify-center">
                {signingIn ? 'Signing in…' : 'Sign in'}
              </button>
              <button type="button" onClick={() => setUseLink(true)}
                className="mt-3 w-full text-xs text-teal hover:underline">
                Email me a link instead
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin}>
              <div className="field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                />
              </div>
              {error && (
                <p className="text-xs text-red-600 mb-3 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary btn-lg w-full justify-center"
              >
                {loading ? 'Sending…' : 'Send magic link'}
              </button>
              <p className="text-xs text-brand-mid text-center mt-3">
                We&apos;ll email you a one-click sign-in link.
              </p>
              <button type="button" onClick={() => setUseLink(false)}
                className="mt-3 w-full text-xs text-teal hover:underline">
                Use password instead
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
