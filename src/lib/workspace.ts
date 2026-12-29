export type ScheduledJob = { id:string; name:string; town?:string|null; job_type?:string|null; job_booked_at:string; progress:string }
export type CalendarDay = {date:string; jobs:ScheduledJob[]}
export type Forecast = {risk:'dry'|'rain'|'wind'|'frost'; label:string; percent?:number}
export const gbp=(value:number, decimals=0)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',minimumFractionDigits:decimals,maximumFractionDigits:decimals}).format(value)
export function localKey(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function startOfWeek(d:Date){const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x}
export function addDays(d:Date,n:number){const x=new Date(d);x.setDate(x.getDate()+n);return x}
export function weekDays(d:Date,jobs:ScheduledJob[]):CalendarDay[]{const monday=startOfWeek(d);return Array.from({length:7},(_,i)=>{const date=localKey(addDays(monday,i));return {date,jobs:jobs.filter(j=>localKey(new Date(j.job_booked_at))===date).sort((a,b)=>a.job_booked_at.localeCompare(b.job_booked_at))}})}
export function monthRange(d:Date){return {start:localKey(new Date(d.getFullYear(),d.getMonth(),1)),next:localKey(new Date(d.getFullYear(),d.getMonth()+1,1)),previous:localKey(new Date(d.getFullYear(),d.getMonth()-1,1))}}
export function paidBuckets(rows:{date_paid:string|null;total_paid?:number|null;price?:number;tip?:number}[],d:Date){const month=monthRange(d);const end=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();return Array.from({length:Math.ceil(end/7)},(_,i)=>{const from=1+i*7;const to=Math.min(end,from+6);return {label:`${from}–${to}`,value:rows.filter(r=>r.date_paid&&r.date_paid>=month.start&&r.date_paid<month.next&&Number(r.date_paid.slice(8,10))>=from&&Number(r.date_paid.slice(8,10))<=to).reduce((a,r)=>a+Number(r.total_paid??(Number(r.price??0)+Number(r.tip??0))),0),current:d.getDate()>=from&&d.getDate()<=to}})}
export const moneyReceived=(row:{total_paid?:number|null;price?:number;tip?:number})=>Number(row.total_paid??(Number(row.price??0)+Number(row.tip??0)))
