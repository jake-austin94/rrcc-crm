'use client'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import WorkspaceNav from '@/components/WorkspaceNav'

export default function Nav() {
 const router=useRouter()
 async function signOut(){
   await createClient().auth.signOut({scope:'local'})
   router.push('/login')
 }
 return <WorkspaceNav signOut={signOut}/>
}
