'use client'
import {useState,useMemo} from 'react'
import WorkspaceNav,{Icon} from '@/components/WorkspaceNav'
import TodayWorkspace,{type TodayData,type Activity} from '@/components/TodayWorkspace'
import WeekPlanner from '@/components/WeekPlanner'
import AutomationStudio from '@/components/AutomationStudio'
import {localKey,startOfWeek,addDays,gbp,type ScheduledJob,type Forecast} from '@/lib/workspace'

const demoDate=(day:number,hour=9)=>{const d=addDays(startOfWeek(new Date()),day);d.setHours(hour,0,0,0);return d.toISOString()}
const jobData:ScheduledJob[]=[
 {id:'job-1',name:'M. Taylor',job_type:'Roof clean',town:'Fordham',job_booked_at:demoDate(0),progress:'Booked'},
 {id:'job-2',name:'A. Hughes',job_type:'Render clean',town:'Newmarket',job_booked_at:demoDate(1),progress:'Booked'},
 {id:'job-3',name:'S. Bennett',job_type:'Roof treatment',town:'Ely',job_booked_at:demoDate(2),progress:'Booked'},
 {id:'job-4',name:'P. Adams',job_type:'Gutter clean',town:'Burwell',job_booked_at:demoDate(3),progress:'Booked'},
 {id:'job-5',name:'J. Clarke',job_type:'Roof steam clean',town:'Soham',job_booked_at:demoDate(3,13),progress:'Booked'},
 {id:'job-6',name:'L. Morgan',job_type:'Site assessment',town:'Cambridge',job_booked_at:demoDate(4),progress:'Assessment Booked'},
]
const inMonth=(day:number,previous=false)=>localKey(new Date(new Date().getFullYear(),new Date().getMonth()-(previous?1:0),day))
const samplePaid=[1,8,15,22,24].map((day,i)=>({id:'paid-'+i,lead_id:'example',invoice_number:'DEMO-'+i,status:'paid',price:[3100,4850,3700,2650,900][i],tip:0,total_paid:[3100,4850,3700,2650,900][i],date_paid:inMonth(Math.min(day,new Date().getDate())),invoice_date:inMonth(day)}))
const baseData:TodayData={jobs:jobData,leads:[{id:'lead-1',name:'Alex White',town:'Newmarket',job_type:'Roof clean',progress:'New Enquiry'},{id:'lead-2',name:'Morgan Reed',town:'Fordham',job_type:'Render treatment',progress:'New Enquiry'},{id:'lead-3',name:'Sam Ellis',town:'Ely',job_type:'Gutter clearance',progress:'New Enquiry'}],quotes:[{id:'q1',lead_id:'lq1',lead_name:'Chris Lane',quote_number:'DEMO-Q12',updated_at:addDays(new Date(),-9).toISOString()},{id:'q2',lead_id:'lq2',lead_name:'Robin Green',quote_number:'DEMO-Q14',updated_at:addDays(new Date(),-7).toISOString()}],unpaid:[{id:'i1',lead_id:'li1',invoice_number:'DEMO-019',status:'overdue',price:840,tip:0,date_paid:null,invoice_date:inMonth(2),leads:{id:'li1',name:'Harper Wood'}},{id:'i2',lead_id:'li2',invoice_number:'DEMO-021',status:'unpaid',price:1250,tip:0,date_paid:null,invoice_date:inMonth(5),leads:{id:'li2',name:'Riley Stone'}}],paid:[...samplePaid,{id:'last-month',lead_id:'example',invoice_number:'DEMO-OLD',status:'paid',price:11250,tip:0,total_paid:11250,date_paid:inMonth(15,true),invoice_date:inMonth(15,true)}],invoiced:17290,newCount:3,quoteCount:2}
const start=startOfWeek(new Date())
const exampleForecasts:Record<string,Forecast>=Object.fromEntries(Array.from({length:7},(_,i)=>[localKey(addDays(start,i)),i===3?{risk:'rain',label:'Heavy rain · 92%',percent:92}:{risk:'dry',label:'Dry'}]))
export default function DemoPage(){
 const [page,setPage]=useState('/')
 const [date,setDate]=useState(()=>new Date())
 const [jobs,setJobs]=useState(jobData)
 const [activity,setActivity]=useState<Activity[]>([])
 const [detail,setDetail]=useState<{title:string;body:string}|null>(null)
 const [weatherOpen,setWeatherOpen]=useState(false)
 const forecastDay=localKey(addDays(start,3))
 const weatherJobs=jobs.filter(j=>localKey(new Date(j.job_booked_at))===forecastDay&&j.progress==='Booked')
 const sample=useMemo(()=>({...baseData,jobs}),[jobs])
 function addActivity(a:Activity){setActivity(v=>[a,...v])}
 function navigate(href:string){
  if(['/','/week','/automations'].includes(href)){setPage(href);setDetail(null);return}
  const id=href.split('id=')[1]
  const l=sample.leads.find(x=>x.id===id),i=sample.unpaid.find(x=>x.id===id),q=sample.quotes.find(x=>x.lead_id===id)
  if(l||i||q){setDetail({title:l?.name??i?.leads?.name??q?.lead_name??'Example record',body:l?`${l.job_type} · ${l.town} · ${l.progress}`:i?`${i.invoice_number} · ${gbp(i.price)} · ${i.status}`:`${q?.quote_number} · Awaiting response`});return}
  setDetail({title:'Existing CRM module',body:'This preview contains synthetic records only. On the real redesigned CRM, this action opens your existing secured form, list or report.'})
 }
 function jobClick(j:ScheduledJob){setDetail({title:j.name,body:`${j.job_type} · ${j.town} · ${new Date(j.job_booked_at).toLocaleString('en-GB',{weekday:'long',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}`})}
 function applyDemoMove(){setJobs(old=>old.map(j=>{if(!weatherJobs.some(w=>w.id===j.id))return j;const d=addDays(new Date(j.job_booked_at),4);return {...j,job_booked_at:d.toISOString()}}));addActivity({title:'Example weather reschedule',detail:`${weatherJobs.length} example jobs moved to next week; no customer message sent`,time:'Just now'});setWeatherOpen(false)}
 return <div className="workspace-shell"><WorkspaceNav demoPath={page} onDemoNavigate={navigate}/><main className="workspace-main demo-main">
  <div className="demo-banner"><strong>Design preview</strong><span>100% sample data · no live actions</span><button onClick={()=>{setPage('/');setDate(new Date());setJobs(jobData);setActivity([]);setDetail(null);setWeatherOpen(false)}}>Reset demo</button></div>
  {page==='/'?<TodayWorkspace data={sample} date={date} onDate={setDate} forecasts={exampleForecasts} demo activity={activity} onDemo={navigate} onJobClick={jobClick} onWeatherReview={()=>setWeatherOpen(true)}/>:page==='/week'?<><header className="workspace-hero"><div><h1>Plan your week.</h1><p>Example bookings, weather and alternative dates.</p></div><button className="workspace-primary" onClick={()=>setWeatherOpen(true)} disabled={!weatherJobs.length}>Review suggested moves</button></header><WeekPlanner date={date} jobs={jobs} onChange={setDate} forecasts={exampleForecasts} demo onJobClick={jobClick}/></>:<AutomationStudio demo onActivity={addActivity}/>}
  {(detail||weatherOpen)&&<div className="workspace-modal-backdrop" onClick={()=>{setDetail(null);setWeatherOpen(false)}}><section className="workspace-card workspace-modal" role="dialog" aria-modal="true" aria-label={detail?.title??'Review example weather moves'} onClick={e=>e.stopPropagation()}><div className="workspace-card-heading"><h2>{detail?.title??'Review example weather moves'}</h2><button className="workspace-icon-button" aria-label="Close" onClick={()=>{setDetail(null);setWeatherOpen(false)}}><Icon name="x"/></button></div>{detail?<p>{detail.body}</p>:<><p>{weatherJobs.length} synthetic outdoor bookings overlap the example rain forecast. Proposed move: next Monday, at the same times. This example only changes demo records and will not text anyone.</p>{weatherJobs.map(j=><div className="workspace-row" key={j.id}><span className="workspace-row-main"><strong>{j.name}</strong><small>{j.job_type}</small></span><span>Next Monday</span></div>)}<button className="workspace-primary" onClick={applyDemoMove} disabled={!weatherJobs.length}>Apply example move</button></>}</section></div>}
 </main></div>
}
