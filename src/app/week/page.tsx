'use client'
import {useState} from 'react'
import {useAsync,Loading,useRefresh} from '@/lib/data'
import {createClient} from '@/lib/supabase'
import {addDays,startOfWeek,type ScheduledJob} from '@/lib/workspace'
import WeekPlanner from '@/components/WeekPlanner'
import Link from 'next/link'
import {Icon} from '@/components/WorkspaceNav'
export default function WeekPage(){
 const [date,setDate]=useState(()=>new Date())
 const start=startOfWeek(date), from=start.toISOString(), to=addDays(start,7).toISOString()
 const refresh=useRefresh()
 const {data,error}=useAsync(async()=>{
  const {data,error}=await createClient().from('leads').select('id,name,town,job_type,job_booked_at,progress').gte('job_booked_at',from).lt('job_booked_at',to).in('progress',['Booked','Site Visit Booked','Assessment Booked']).order('job_booked_at')
  if(error)throw error
  return (data??[]) as ScheduledJob[]
 },[from,to])
 return <><header className="workspace-hero"><div><p className="workspace-eyebrow">OPERATIONS</p><h1>Plan your week.</h1><p>See booked work and assessments in one place.</p></div><Link href="/leads/new" className="workspace-primary"><Icon name="plus"/> New enquiry</Link></header>
 {error?<div className="workspace-card workspace-error"><p>Could not load the schedule. No changes have been made.</p><button onClick={refresh} className="workspace-primary">Retry</button></div>:!data?<Loading/>:<WeekPlanner date={date} jobs={data} onChange={setDate}/>}
 <div className="workspace-card workspace-info"><Icon name="cloud" size={25}/><div><h2>Weather-aware scheduling</h2><p>Forecast integration is not connected yet. Open a job to adjust its existing booking manually. No customer messages are sent from this page.</p></div><Link href="/automations" className="workspace-secondary">Explore workflow</Link></div>
 </>
}
