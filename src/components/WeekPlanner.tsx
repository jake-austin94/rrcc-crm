'use client'
import Link from 'next/link'
import { Icon } from './WorkspaceNav'
import { localKey,addDays,startOfWeek, weekDays, type ScheduledJob,type Forecast } from '@/lib/workspace'
import { leadHref } from '@/lib/routes'

export default function WeekPlanner({date,jobs,onChange,forecasts={},demo=false,onJobClick}: {date:Date;jobs:ScheduledJob[];onChange:(d:Date)=>void;forecasts?:Record<string,Forecast>;demo?:boolean;onJobClick?:(job:ScheduledJob)=>void}) {
 const days=weekDays(date,jobs)
 const monday=startOfWeek(date)
 const title=monday.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' – '+addDays(monday,6).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
 return <section className="workspace-card week-card">
  <div className="workspace-card-heading week-heading"><div><p className="workspace-eyebrow">YOUR SCHEDULE</p><h2>{title}</h2><p>Booked jobs and assessments{demo?' · example forecast':' · forecast integration not connected'}</p></div><div className="week-controls"><button aria-label="Previous week" onClick={()=>onChange(addDays(date,-7))}>‹</button><button onClick={()=>onChange(new Date())}>This week</button><button aria-label="Next week" onClick={()=>onChange(addDays(date,7))}>›</button></div></div>
  <div className="week-grid">{days.map(day=>{
   const d=new Date(day.date+'T12:00:00'), f=forecasts[day.date], risk=f&&f.risk!=='dry', today=day.date===localKey(new Date())
   return <div key={day.date} className={'week-day '+(risk?'week-risk ':'')+(today?'week-today':'')}>
    <div className="week-day-top"><span>{d.toLocaleDateString('en-GB',{weekday:'short'})} <strong>{d.getDate()}</strong></span>{f&&<Icon name={risk?'cloud':'sun'} size={16}/>}</div>
    <p className="week-weather">{f?f.label:'Forecast not linked'}</p>
    <div className="week-jobs">{day.jobs.length?day.jobs.map(j=>{
      const content=<><strong>{j.name}</strong><span>{j.job_type||j.progress}{j.town?' · '+j.town:''}</span></>
      return onJobClick?<button key={j.id} onClick={()=>onJobClick(j)} className="week-job">{content}</button>:<Link key={j.id} href={leadHref(j.id)} className="week-job">{content}</Link>
    }):<span className="week-empty">No jobs</span>}</div>
   </div>
  })}</div>
 </section>
}
