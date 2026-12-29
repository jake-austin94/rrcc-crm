'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

export default function Nav() {
  const pathname = (usePathname() ?? '/').replace(/\/$/, '') || '/'
  const router = useRouter()
  const supabase = createClient()

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href)

  const navLink = (href: string, label: string, icon: string) => (
    <Link
      href={href}
      className={`flex items-center gap-1.5 px-3.5 py-1 text-sm font-medium rounded-lg transition-colors
        ${isActive(href)
          ? 'bg-teal text-white'
          : 'text-white/70 hover:text-white hover:bg-white/10'}`}
    >
      <span>{icon}</span> {label}
    </Link>
  )

  async function signOut() {
    await supabase.auth.signOut({ scope: 'local' }) // keep other devices signed in
    router.push('/login')
  }

  return (
    <nav className="bg-brand-dark text-white sticky top-0 z-50 shadow-lg">
      <div className="max-w-2xl mx-auto px-4 flex items-center gap-2 h-14">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 mr-2 no-underline">
          <div className="w-8 h-8 rounded-lg bg-teal flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            R&R
          </div>
          <div className="hidden sm:block">
            <div className="text-sm font-semibold text-white leading-tight">R&R CRM</div>
            <div className="text-[10px] text-white/40">Roof &amp; Render</div>
          </div>
        </Link>

        {/* Nav links */}
        <div className="flex items-center gap-1 flex-1 overflow-x-auto">
          {navLink('/', '🏠', 'Home')}
          {navLink('/leads', '👥', 'Leads')}
          {navLink('/quotes', '📄', 'Quotes')}
          {navLink('/invoices', '💷', 'Invoices')}
          {navLink('/money', '🏦', 'Money')}
          {navLink('/follow-ups', '📬', 'Follow-ups')}
          {navLink('/analytics', '📊', 'Analytics')}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0 ml-2">
          <Link href="/leads/new"
            className="hidden sm:flex btn btn-primary btn-sm">
            + Lead
          </Link>
          <Link href="/account" className="text-white/50 hover:text-white text-xs px-2">
            Password
          </Link>
          <button onClick={signOut}
            className="text-white/50 hover:text-white text-xs transition-colors px-2">
            Sign out
          </button>
        </div>
      </div>
    </nav>
  )
}
