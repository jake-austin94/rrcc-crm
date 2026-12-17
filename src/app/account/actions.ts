'use server'
import { createServerSupabaseClient } from '@/lib/supabase-server'

export async function setPassword(_prev: { error: string; done: boolean }, formData: FormData) {
  const password = String(formData.get('password') ?? '')
  if (password.length < 10) return { error: 'Use at least 10 characters.', done: false }
  if (password !== formData.get('confirm')) return { error: "Passwords don't match.", done: false }

  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'You are signed out. Sign in again.', done: false }

  const { error } = await supabase.auth.updateUser({ password })
  return error ? { error: error.message, done: false } : { error: '', done: true }
}
