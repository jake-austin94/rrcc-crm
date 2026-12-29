'use client'
import {useState} from 'react'
import Link from 'next/link'
import {Icon} from './WorkspaceNav'
import WeekPlanner from './WeekPlanner'
import {gbp,localKey,moneyReceived,paidBuckets,monthRange, type Forecast,type ScheduledJob} from '@/lib/workspace'
import {leadHref,invoiceHref} from '@/lib/routes'

export type LeadCard={id:string;name:string;town?:string|null;job_type?:string|null;progress:string}
export type QuoteCard={id:string;lead_id:string;lead_name:string;lead_town?:string|null;quote_number:string;updated_at:string}
export type InvoiceCard={id:string;lead_id:string;invoice_number:string;status:string;price:number;tip:number;total_paid?:number|null;date_paid:string|null;invoice_date:string;leads?:{id:string;name:string;town?:string|null}|null}
export type TodayData={jobs:ScheduledJob[];leads:LeadCard[];quotes:QuoteCard[];unpaid:InvoiceCard[];paid:InvoiceCard[];invoiced:number;newCount:number;quoteCount:number}
export type Activity={title:string;detail:string;time:string}
const initials=(name:string)=>name.split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase()||'RR'
export function ActionLink({href,onDemo,children,className='workspace-text-link'}:{href:string;onDemo?:(href:string)=>void;children:React.ReactNode;className?:string}){
 return onDemo?<button className={className} onClick={()=>onDemo(href)}>{children}</button>:<Link className={className} href={href}>{children}</Link>
}
export default function TodayWorkspace({data,date,onDate,forecasts={},demo=false,activity=[],onDemo,onJobClick,onWeatherReview}:{
 data:TodayData;date:Date;onDate:(date:Date)=>void;forecasts?:Record<string,Forecast>;demo?:boolean;activity?:Activity[];onDemo?:(href:string)=>void;onJobClick?:(job:ScheduledJob)=>void;onWeatherReview?:()=>void
}){
 const now=new Date()
 const month=monthRange(now)
 const current=data.paid.filter(r=>r.date_paid&&r.date_paid>=month.start&&r.date_paid<month.next)
 const prev=data.paid.filter(r=>r.date_paid&&r.date_paid>=month.previous&&r.date_paid<month.start)
 const received=current.reduce((s,r)=>s+moneyReceived(r),0)
 const previous=prev.reduce((s,r)=>s+moneyReceived(r),0)
 const owed=data.unpaid.reduce((s,r)=>s+Number(r.price),0)
 const riskJobs=data.jobs.filter(j=>{const f=forecasts[localKey(new Date(j.job_booked_at))];return f&&f.risk!=='dry'})
 const actions=data.newCount+data.quoteCount+data.unpaid.filter(i=>i.status==='overdue').length
 const buckets=paidBuckets(current,now), max=Math.max(1,...buckets.map(b=>b.value))
 const demoNavigate=onDemo
 return <div className="workspace-today">
   <div className="workspace-topline"><span>{now.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</span><span className={demo?'workspace-status workspace-demo':'workspace-status'}><i/>{demo?'SAMPLE DATA · PREVIEW':'CRM workspace'}</span></div>
   <header className="workspace-hero"><div><h1>Good {now.getHours()<12?'morning':now.getHours()<18?'afternoon':'evening'}, Jake.</h1><p>{demo&&riskJobs.length?<><strong>{riskJobs.length} jobs may need moving.</strong> Check the example weather before heading out.</>:actions?<><strong>{actions} things to look at.</strong> Here’s what needs your attention.</>:<>You're up to date. Here’s your business at a glance.</>}</p></div><div className="workspace-hero-actions"><ActionLink href="/leads/new" onDemo={demoNavigate} className="workspace-primary"><Icon name="plus" size={18}/> New enquiry</ActionLink><ActionLink href="/quotes/new" onDemo={demoNavigate} className="workspace-secondary">New quote <Icon name="arrow" size={16}/></ActionLink></div></header>
   {riskJobs.length>0&&<div className="workspace-weather-alert"><Icon name="cloud" size={25}/><div><strong>Weather watch · {riskJobs.length} example job{riskJobs.length!==1?'s':''}</strong><p>Review affected work and alternative dates before contacting customers.</p></div>{onWeatherReview&&<button onClick={onWeatherReview} className="workspace-primary">Review suggested moves</button>}</div>}
   <WeekPlanner date={date} jobs={data.jobs} onChange={onDate} forecasts={forecasts} demo={demo} onJobClick={onJobClick}/>
   <div className="workspace-dashboard-grid">
     <section className="workspace-card">
       <div className="workspace-card-heading"><div><p className="workspace-eyebrow">PIPELINE</p><h2>New work</h2></div><span className="workspace-count">{data.newCount}</span></div>
       <div className="workspace-rows">{data.leads.length?data.leads.slice(0,4).map(l=><ActionLink key={l.id} href={leadHref(l.id)} onDemo={demoNavigate} className="workspace-row"><span className="workspace-person">{initials(l.name)}</span><span className="workspace-row-main"><strong>{l.name}</strong><small>{[l.job_type,l.town].filter(Boolean).join(' · ')||l.progress}</small></span><span className="workspace-pill">{l.progress}</span></ActionLink>):<p className="workspace-empty">No new enquiries to review.</p>}</div>
       <ActionLink href="/leads" onDemo={demoNavigate} className="workspace-card-footer">View all enquiries <Icon name="arrow" size={16}/></ActionLink>
       <div className="workspace-card-heading workspace-subhead"><div><h2>Quotes to follow up</h2><p>Sent 7+ days ago</p></div><span className="workspace-count">{data.quoteCount}</span></div>
       <div className="workspace-rows">{data.quotes.length?data.quotes.slice(0,3).map(q=><ActionLink href={leadHref(q.lead_id)} key={q.id} onDemo={demoNavigate} className="workspace-row"><span className="workspace-person"><Icon name="quote" size={16}/></span><span className="workspace-row-main"><strong>{q.lead_name}</strong><small>{q.quote_number} · {Math.max(0,Math.floor((Date.now()-new Date(q.updated_at).getTime())/86400000))} days</small></span><span className="workspace-text-link">Review →</span></ActionLink>):<p className="workspace-empty">All caught up.</p>}</div>
       <ActionLink href="/follow-ups" onDemo={demoNavigate} className="workspace-card-footer">Open follow-ups <Icon name="arrow" size={16}/></ActionLink>
     </section>
     <div className="workspace-column">
       <section className="workspace-card workspace-money">
        <div className="workspace-card-heading"><div><p className="workspace-eyebrow">CASH FLOW</p><h2>Paid in this month</h2></div><Icon name="chart"/></div>
        <div className="workspace-money-value"><strong>{gbp(received)}</strong><span className={received>=previous?'workspace-positive':'workspace-muted'}>{received>=previous?'+':'−'}{gbp(Math.abs(received-previous))} vs last month</span></div>
        <div className="workspace-bars" aria-label="Paid revenue by day range this month">{buckets.map(b=><div className="workspace-bar-group" key={b.label}><small>{gbp(b.value)}</small><div className="workspace-bar-track"><div style={{height:`${b.value/max*100}%`}} className={b.current?'workspace-bar workspace-bar-current':'workspace-bar'}/></div><span>{b.label}</span></div>)}</div>
        <div className="workspace-invoiced"><span>Invoiced this month</span><strong>{gbp(data.invoiced)}</strong></div>
       </section>
       <section className="workspace-card">
        <div className="workspace-card-heading"><div><p className="workspace-eyebrow">OUTSTANDING</p><h2>Owed to you</h2></div><strong className="workspace-owed">{gbp(owed)}</strong></div>
        <div className="workspace-rows">{data.unpaid.length?data.unpaid.slice(0,4).map(i=><ActionLink key={i.id} href={invoiceHref(i.id)} onDemo={demoNavigate} className="workspace-row"><span className="workspace-person">{initials(i.leads?.name??'Invoice')}</span><span className="workspace-row-main"><strong>{i.leads?.name??i.invoice_number}</strong><small>{i.invoice_number} · {i.status==='overdue'?'Marked overdue':'Unpaid'}</small></span><strong className="workspace-row-amount">{gbp(Number(i.price))}</strong></ActionLink>):<p className="workspace-empty">Nothing outstanding.</p>}</div>
        <ActionLink href="/invoices" onDemo={demoNavigate} className="workspace-card-footer">View invoices <Icon name="arrow" size={16}/></ActionLink>
       </section>
     </div>
     <section className="workspace-card workspace-activity"><div className="workspace-card-heading"><div><p className="workspace-eyebrow">BUSINESS ASSISTANT</p><h2>Runs itself</h2></div><span className="workspace-automation-icon"><Icon name="bolt"/></span></div>
      <div className="workspace-activity-status"><span className="workspace-status workspace-demo"><i/>{demo?'Simulation only':'Not connected'}</span><p>{demo?'Safe example activity. Nothing is sent.':'Workflow settings and simulator are ready for testing. No live automations have been enabled.'}</p></div>
      {activity.length>0?<div className="workspace-rows">{activity.slice(0,4).map((a,i)=><div className="workspace-row" key={i}><span className="workspace-done"><Icon name="check" size={15}/></span><span className="workspace-row-main"><strong>{a.title}</strong><small>{a.detail}</small></span><small className="workspace-muted">{a.time}</small></div>)}</div>:<p className="workspace-empty">No automation runs yet. Try a simulation to see how a rule would behave.</p>}
      <div className="workspace-rule-list">{['Missed call text-back','Weather checks','Quote follow-ups','Invoice reminders','Google review requests'].map(rule=><div key={rule}><span>{rule}</span><span className="workspace-disabled-pill">{demo?'Demo':'Off'}</span></div>)}</div>
      <ActionLink href="/automations" onDemo={demoNavigate} className="workspace-card-footer">Manage automations <Icon name="arrow" size={16}/></ActionLink>
     </section>
   </div>
 </div>
}
