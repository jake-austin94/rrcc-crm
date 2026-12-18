'use client'
// Magic-link landing page: swaps the ?code= for a session, then goes to the dashboard.
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'

export default function AuthCallback() {
  const router = useRouter()
  const [error, setError] = useState('')

  useEffect(() => {
    const supabase = createClient()
    const code = new URLSearchParams(window.location.search).get('code')
    ;(async () => {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code)
        if (error) return setError(error.message)
      }
      const { data } = await supabase.auth.getSession()
      if (data.session) router.replace('/')
      else setError('That sign-in link has expired or was opened in a different browser. Request a new one.')
    })()
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center px-4 text-sm text-brand-mid text-center">
      {error ? (
        <div>
          <p className="text-red-600 mb-3">{error}</p>
          <a href={`${process.env.NEXT_PUBLIC_APP_BASE ?? ''}/login/`} className="text-teal">Back to sign in</a>
        </div>
      ) : 'Signing you in…'}
    </div>
  )
}
