import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session — don't write any logic between createServerClient and getUser()
  const { data: { user } } = await supabase.auth.getUser()

  const isAuthRoute = request.nextUrl.pathname.startsWith('/login') ||
                      request.nextUrl.pathname.startsWith('/auth')
  const isApiRoute  = request.nextUrl.pathname.startsWith('/api')

  // Allow API routes (webhook doesn't need a session) and auth routes through
  if (isApiRoute || isAuthRoute) return supabaseResponse

  // Redirect unauthenticated users to login
  if (!user) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Re-issue the auth cookies from the server on each visit. iOS Safari caps
  // cookies written by page JavaScript at 7 days, which signs you out.
  request.cookies.getAll()
    .filter(({ name, value }) => /^sb-.+-auth-token(\.\d+)?$/.test(name) && value)
    .forEach(({ name, value }) =>
      supabaseResponse.cookies.set(name, value, {
        path: '/', sameSite: 'lax', maxAge: 60 * 60 * 24 * 400,
      })
    )

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|quote-generator\\.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
