'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, useRefresh, Loading } from '@/lib/data'
import { bank, type Connection } from '@/lib/money'
import { Failed } from '@/components/MoneyTabs'

const TICK = ['account:read', 'account-list:read', 'balance:read', 'transaction:read']

export default function ConnectPage() {
  const router = useRouter()
  const refresh = useRefresh()
  const [token, setToken] = useState('')
  const [start, setStart] = useState('2026-04-06')
  const [choose, setChoose] = useState<{ uid: string; name: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const { data: conn, loading } = useAsync(async () =>
    (await createClient().from('bank_connection').select('*').maybeSingle()).data as Connection | null)

  async function connect(accountUid?: string) {
    setBusy(true); setProblem('')
    try {
      const r = await bank('connect', { token, startFrom: start, accountUid })
      if (r.choose) setChoose(r.choose)
      else { setToken(''); refresh(); router.push('/money'); return }
    } catch (e) { setProblem((e as Error).message) }
    setBusy(false)
  }
  async function disconnect() {
    setBusy(true); setProblem('')
    try { await bank('disconnect'); refresh() } catch (e) { setProblem((e as Error).message) }
    setBusy(false)
  }

  if (loading) return <Loading />
  const on = conn && conn.last_error !== 'Not connected'
  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <Link href="/money" className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">Bank connection</h1>
      </div>
      <Failed message={problem} />

      {on && (
        <div className="card p-4 mb-4">
          <div className="font-medium">{conn.account_name ?? 'Starling'} is connected</div>
          <p className="text-sm text-brand-mid mt-1 mb-3">Read only, from {new Date(conn.start_from).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
          <button className="btn btn-danger btn-sm" disabled={busy} onClick={disconnect}>Disconnect</button>
          <p className="text-xs text-brand-mid mt-2">This forgets the key. Payments and receipts already here stay. Delete the key at Starling too.</p>
        </div>
      )}

      {choose.length > 0 ? (
        <div className="card p-4">
          <div className="font-medium mb-3">Which account is for the business?</div>
          {choose.map(a => <button key={a.uid} disabled={busy} className="btn btn-outline w-full justify-center mb-2" onClick={() => connect(a.uid)}>{a.name}</button>)}
        </div>
      ) : (
        <form className="card p-4" onSubmit={e => { e.preventDefault(); connect() }}>
          <div className="font-medium mb-2">{on ? 'Use a new key' : 'Connect Starling'}</div>
          <ol className="text-sm text-brand-mid list-decimal pl-5 space-y-1.5 mb-4">
            <li>Sign in at <a className="text-teal" href="https://developer.starlingbank.com" target="_blank" rel="noopener noreferrer">developer.starlingbank.com</a>.</li>
            <li>Open Personal Access, add your business account and approve it in the Starling app.</li>
            <li>Create a token and tick only these four: <span className="font-mono text-xs text-brand-dark">{TICK.join(', ')}</span>.</li>
            <li>Copy it and paste it here. A key that can do more than read is refused.</li>
          </ol>
          <div className="field">
            <label htmlFor="token">Key from Starling</label>
            <input id="token" type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="start">Read payments from</label>
            <input id="start" type="date" value={start} onChange={e => setStart(e.target.value)} required />
          </div>
          <button className="btn btn-primary btn-lg w-full justify-center" disabled={busy || !token}>{busy ? 'Connecting…' : 'Connect'}</button>
          <p className="text-xs text-brand-mid mt-3">The key is stored encrypted and never shown again, not even here.</p>
        </form>
      )}
    </>
  )
}
