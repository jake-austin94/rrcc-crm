'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

export type IconName = 'home' | 'calendar' | 'inbox' | 'users' | 'quote' | 'money' | 'chart' | 'bolt' | 'settings' | 'arrow' | 'plus' | 'clock' | 'cloud' | 'sun' | 'phone' | 'star' | 'box' | 'check' | 'menu' | 'x'
const icons: Record<IconName, string> = {
 home:'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z', calendar:'M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16', inbox:'M3 5h18v14H3z M3 13h5l2 3h4l2-3h5', users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8', quote:'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h8', money:'M12 3v18 M17 7H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H7', chart:'M4 4v16h16 M8 16v-5 M13 16V7 M18 16v-3', bolt:'M13 2 4 14h7l-1 8 10-12h-7z', settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2', arrow:'M5 12h14 M12 5l7 7-7 7', plus:'M12 5v14 M5 12h14', clock:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 7v5l3 2', cloud:'M7 15a4 4 0 1 1 .7-7.9A6 6 0 0 1 19 9a3 3 0 0 1 0 6 M8 17l-1 3 M13 17l-1 3 M18 17l-1 3', sun:'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2', phone:'M6 3 3 6c0 8 7 15 15 15l3-3-5-4-3 3a12 12 0 0 1-6-6l3-3z', star:'m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z', box:'M3 7 12 3l9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10', check:'m5 12 4 4L19 6', menu:'M4 6h16 M4 12h16 M4 18h16', x:'m6 6 12 12 M18 6 6 18',
}
export function Icon({name,size=19}: {name:IconName,size?:number}) {
 return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]}/></svg>
}
export const navGroups:{label:string,items:{href:string,label:string,icon:IconName}[]}[]=[
 {label:'Day to day',items:[{href:'/',label:'Today',icon:'home'},{href:'/week',label:'Week & jobs',icon:'calendar'},{href:'/leads',label:'New work & customers',icon:'users'},{href:'/follow-ups',label:'Follow-ups',icon:'inbox'}]},
 {label:'Money',items:[{href:'/quotes',label:'Quotes',icon:'quote'},{href:'/invoices',label:'Invoices',icon:'money'},{href:'/money',label:'Payments & expenses',icon:'check'},{href:'/analytics',label:'Reports',icon:'chart'},{href:'/overview',label:'Revenue overview',icon:'chart'}]},
 {label:'Runs in the background',items:[{href:'/automations',label:'Automations',icon:'bolt'}]}
]
export default function WorkspaceNav({signOut,demoPath,onDemoNavigate}: {signOut?:()=>void,demoPath?:string,onDemoNavigate?:(href:string)=>void}) {
 const pathname=usePathname()
 const current=(demoPath??pathname??'/').replace(/\/$/,'')||'/'
 const [open,setOpen]=useState(false)
 const isActive=(href:string)=>href==='/'?current==='/':current===href||current.startsWith(href+'/')
 const link=(href:string,label:string,icon:IconName)=>{
   const cls='workspace-link '+(isActive(href)?'workspace-link-active':'')
   const content=<><Icon name={icon}/><span>{label}</span></>
   return onDemoNavigate?<button key={href} className={cls} onClick={()=>{onDemoNavigate(href);setOpen(false)}} aria-current={isActive(href)?'page':undefined}>{content}</button>:<Link key={href} href={href} className={cls} onClick={()=>setOpen(false)} aria-current={isActive(href)?'page':undefined}>{content}</Link>
 }
 return <>
  <header className="workspace-mobilebar"><div className="workspace-brand"><span className="workspace-logo">R<span>&</span>R</span><span>Roof & Render</span></div><button className="workspace-icon-button" onClick={()=>setOpen(!open)} aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open}><Icon name={open?'x':'menu'}/></button></header>
  {open&&<button className="workspace-scrim" aria-label="Close navigation" onClick={()=>setOpen(false)}/>}
  <aside className={'workspace-sidebar '+(open?'workspace-sidebar-open':'')}>
   <div className="workspace-brand"><span className="workspace-logo">R<span>&</span>R</span><div><strong>Roof & Render</strong><small>BUSINESS WORKSPACE</small></div></div>
   <div className="workspace-sidebar-body">
    {navGroups.map(g=><section className="workspace-nav-group" key={g.label}><p>{g.label}</p>{g.items.map(i=>link(i.href,i.label,i.icon))}</section>)}
   </div>
   <div className="workspace-user"><span className="workspace-avatar">JA</span><div><strong>Jake Austin</strong><small>{onDemoNavigate?'Preview workspace':'Roof & Render'}</small></div>{!onDemoNavigate&&<Link href="/account" title="Account settings"><Icon name="settings" size={18}/></Link>}</div>
   {signOut&&<button className="workspace-signout" onClick={signOut}>Sign out</button>}
  </aside>
 </>
}
