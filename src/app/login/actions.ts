'use server'
import { redirect } from 'next/navigation'
import { createServerSupabaseClient } from '@/lib/supabase-server'

// Signing in on the server means the session cookies are set by the server,
// so iOS Safari doesn't cap them at 7 days.
export async function signInWithPassword(_prev: { error: string }, formData: FormData) {
  const supabase = await createServerSupabaseClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  })
  if (error) return { error: error.message }
  redirect('/')
}
