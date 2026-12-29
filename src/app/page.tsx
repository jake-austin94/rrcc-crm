'use client'
import {useState} from 'react'
import {createClient} from '@/lib/supabase'
import {useAsync,Loading} from '@/lib/data'
import TodayWorkspace,{type TodayData,type InvoiceCard} from '@/components/TodayWorkspace'
import {addDays,startOfWeek,monthRange,type ScheduledJob} from '@/lib/workspace'
import {useRefresh} from '@/lib/data'

export default function DashboardPage(){
 const [date,setDate]=useState(()=>new Date())
 const refresh=useRefresh()
 const monday=startOfWeek(date), weekStart=monday.toISOString(), weekEnd=addDays(monday,7).toISOString()
 const month=monthRange(new Date())
 const {data,error}=useAsync(async()=>{
  const s=createClient()
  const results=await Promise.all([
   s.from('leads').select('id,name,town,job_type,job_booked_at,progress').gte('job_booked_at',weekStart).lt('job_booked_at',weekEnd).in('progress',['Booked','Site Visit Booked','Assessment Booked']).order('job_booked_at'),
   s.from('leads').select('id,name,town,job_type,progress',{count:'exact'}).eq('progress','New Enquiry').order('created_at',{ascending:false}).limit(4),
   s.from('quotes_awaiting_reply').select('id,lead_id,lead_name,lead_town,quote_number,updated_at',{count:'exact'}).order('updated_at').limit(3),
   s.from('invoices').select('id,lead_id,invoice_number,status,price,tip,total_paid,date_paid,invoice_date,leads(id,name,town)').in('status',['unpaid','overdue']).order('status').order('invoice_date'),
   s.from('invoices').select('id,lead_id,invoice_number,status,price,tip,total_paid,date_paid,invoice_date').eq('status','paid').gte('date_paid',month.previous).lt('date_paid',month.next),
   s.from('invoices').select('price,tip').gte('invoice_date',month.start).lt('invoice_date',month.next)
  ])
  const failure=results.find(r=>r.error);if(failure?.error)throw failure.error
  const [jobs,leads,quotes,unpaid,paid,invoiced]=results
  const out:TodayData={jobs:(jobs.data??[]) as ScheduledJob[],leads:leads.data??[],quotes:quotes.data??[],unpaid:(unpaid.data??[]).map(r=>({...r,leads:Array.isArray(r.leads)?r.leads[0]??null:r.leads})) as InvoiceCard[],paid:(paid.data??[]) as InvoiceCard[],invoiced:(invoiced.data??[]).reduce((sum,r)=>sum+Number(r.price)+Number(r.tip),0),newCount:leads.count??0,quoteCount:quotes.count??0}
  return out
 },[weekStart,weekEnd,month.start])
 if(error)return <div className="workspace-card workspace-error"><h2>Couldn't load your dashboard</h2><p>Your CRM data is unchanged. Please try again.</p><button className="workspace-primary" onClick={refresh}>Retry</button></div>
 if(!data)return <Loading/>
 return <TodayWorkspace data={data} date={date} onDate={setDate}/>
}
