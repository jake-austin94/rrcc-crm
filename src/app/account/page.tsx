'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase'

export default function AccountPage() {
  const supabase = createClient()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setDone(false)
    if (password.length < 10) return setError('Use at least 10 characters.')
    if (password !== confirm) return setError("Passwords don't match.")
    setSaving(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSaving(false)
    if (error) return setError(error.message)
    setDone(true); setPassword(''); setConfirm('')
  }

  return (
    <div className="card p-6 max-w-sm mx-auto">
      <h1 className="text-base font-semibold mb-4">Set your password</h1>
      <form onSubmit={save}>
        <input type="hidden" name="username" autoComplete="username" value="roofandrendercleaningco@gmail.com" readOnly />
        <div className="field">
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required
            value={password} onChange={e => setPassword(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="confirm">Repeat password</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required
            value={confirm} onChange={e => setConfirm(e.target.value)} />
        </div>
        {error && <p className="text-xs text-red-600 mb-3 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
        {done && <p className="text-xs text-teal mb-3">Password saved. Use it next time you sign in.</p>}
        <button type="submit" disabled={saving} className="btn btn-primary btn-lg w-full justify-center">
          {saving ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </div>
  )
}
