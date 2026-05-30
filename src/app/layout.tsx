import type { Metadata, Viewport } from 'next'
import './globals.css'
import Nav from '@/components/Nav'
import { createServerSupabaseClient } from '@/lib/supabase-server'

export const metadata: Metadata = {
  title: 'R&R CRM',
  description: 'Roof & Render Cleaning Company CRM',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <html lang="en">
      <body>
        {user && <Nav />}
        <main className={user ? 'max-w-2xl mx-auto px-4 py-5' : ''}>
          {children}
        </main>
      </body>
    </html>
  )
}
