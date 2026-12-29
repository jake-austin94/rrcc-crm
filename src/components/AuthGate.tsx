'use client'
// Replaces the old server middleware: keeps signed-out visitors on /login and
// shows the nav only once a session exists. (Data is protected by Supabase RLS,
// so this is for navigation — the database is what actually locks the data.)
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { Session } from '@supabase/supabase-js'
import Nav from '@/components/Nav'
import { createClient } from '@/lib/supabase'
import { RefreshProvider } from '@/lib/data'

const PUBLIC_PATHS = ['/login', '/auth/callback']

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = (usePathname() ?? '/').replace(/\/$/, '')
  if (pathname === '/demo') return <>{children}</>
  return <AuthenticatedGate>{children}</AuthenticatedGate>
}

function AuthenticatedGate({ children }: { children: React.ReactNode }) {
  const pathname = (usePathname() ?? '/').replace(/\/$/, '') || '/'
  const router = useRouter()
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    try {
      // Lets the standalone quote generator (same site) talk to the CRM with your session.
      localStorage.setItem('rrcc-supabase-config', JSON.stringify({
        url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      }))
    } catch { /* storage unavailable */ }
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const isPublic = PUBLIC_PATHS.includes(pathname)

  useEffect(() => {
    if (session === undefined) return
    if (!session && !isPublic) router.replace('/login')
    if (session && pathname === '/login') router.replace('/')
  }, [session, isPublic, pathname, router])

  if (session === undefined) return null
  if (!session && !isPublic) return null

  if (!session) return <main>{children}</main>

  return (
    <RefreshProvider>
      <div className="workspace-shell">
        <Nav />
        <main className="workspace-main">{children}</main>
      </div>
    </RefreshProvider>
  )
}
