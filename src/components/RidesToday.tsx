import {useState} from 'react'
import type {AppData,CalendarEvent} from '../store/model'
import {askText,knownDrivers,rideClashes,ridesOn,seriesFrom,type Ride} from '../store/rides'
import {classTime} from '../store/classSchedule'
import {addDays} from '../store/studyScheduler'
import './rides-today.css'

const short=(t:string)=>classTime(t).replace(':00','')

/** Rides (Today, for a parent; rules in store/rides): today's drives, then tomorrow's, each with when to
 * leave and who's driving. Rides nobody is driving yet, and two rides one driver can't both do, are
 * flagged first. Tap the driver to pick one (Me, someone who's driven before, or a new name), for this
 * time or every week; or send someone a text asking them to drive. */
export default function RidesToday({data,profileId,today,now,me,onSetDriver,onOpen,onWeek}:{
 data:AppData;profileId:string;today:string;now:string;me:string
 onSetDriver:(ids:string[],driver:string)=>void;onOpen:(event:CalendarEvent)=>void;onWeek:()=>void
}){
 const tomorrow=addDays(today,1)
 const todays=ridesOn(data,profileId,today).filter(r=>(r.end??r.start)>=now),next=ridesOn(data,profileId,tomorrow)
 const days=[{date:today,label:'Today',rides:todays},{date:tomorrow,label:'Tomorrow',rides:next}].filter(d=>d.rides.length)
 const kids=data.kids.filter(k=>k.profileId===profileId)
 const kidName=(id:string)=>kids.find(k=>k.id===id)?.name??''
 const who=(r:Ride)=>{const n=r.kids.map(kidName).filter(Boolean);return n.length>1?n.slice(0,-1).join(', ')+' & '+n.at(-1):n[0]??''}
 const face=(r:Ride)=>r.kids.map(id=>kids.find(k=>k.id===id)).filter(Boolean).map(k=>k!.emoji||k!.name.charAt(0).toUpperCase()).join('')
 const drivers=knownDrivers(data,profileId,me)
 const [picking,setPicking]=useState<string|null>(null),[weekly,setWeekly]=useState(true),[other,setOther]=useState('')
 const all=days.flatMap(d=>d.rides),missing=all.filter(r=>!r.driver)
 const clashes=days.flatMap(d=>rideClashes(d.rides).map(c=>({...c,day:d.label})))
 const pick=(r:Ride,driver:string)=>{onSetDriver(weekly?seriesFrom(data,r.event):[r.event.id],driver.trim());setPicking(null);setOther('')}
 const ask=(r:Ride)=>{
  const text=askText(r,who(r)||'the kids',me==='Me'?'':me)
  if(typeof navigator.share==='function')void navigator.share({text}).catch(()=>undefined)
  else window.location.assign('sms:?&body='+encodeURIComponent(text))
 }
 return <section className="wb-panel rides-today" aria-labelledby="rides-h">
  <header><h2 id="rides-h">🚗 Rides</h2><button type="button" className="rides-week" onClick={onWeek}>This week</button></header>
  {!all.length&&<p className="wb-muted rides-empty">No drives today or tomorrow. Give a practice a start time and a place and it shows up here, with when to leave.</p>}
  {(missing.length>0||clashes.length>0)&&<ul className="rides-flags" role="status">
   {clashes.map(c=><li key={c.a.event.id+c.b.event.id} className="is-clash">⚠️ <b>{c.day}:</b> {c.a.event.title} ({c.leg==='pickup'?'ends '+short(c.a.end!):short(c.a.start)}) and {c.b.event.title} ({c.leg==='pickup'?'ends '+short(c.b.end!):short(c.b.start)}) are {c.a.place&&c.b.place?'at different places':'close together'}. {c.a.driver?c.a.driver+' can’t do both '+c.leg+'s.':'That needs two drivers.'}</li>)}
   {missing.length>0&&<li className="is-missing">🙋 {missing.length===1?'1 ride needs':missing.length+' rides need'} a driver</li>}
  </ul>}
  {days.map(d=><div key={d.date} className="rides-day"><h3>{d.label}</h3><ul>{d.rides.map(r=>{const open=picking===r.event.id
   return <li key={r.event.id} className={'rides-row'+(r.driver?'':' is-missing')}>
    <div className="rides-when">{r.leave?<><small>Leave</small><b>{short(r.leave)}</b></>:<b>{short(r.start)}</b>}</div>
    <button type="button" className="rides-what" onClick={()=>onOpen(r.event)} aria-label={'Open '+r.event.title}>
     <strong>{face(r)&&<span className="rides-face" aria-hidden="true">{face(r)}</span>}{r.event.title}</strong>
     <small>{who(r)}{who(r)?' · ':''}{short(r.start)}{r.end?'–'+short(r.end):''}{r.place?' · '+r.place:''}</small>
    </button>
    <button type="button" className={'rides-driver'+(r.driver?'':' is-missing')} aria-expanded={open} onClick={()=>{setPicking(open?null:r.event.id);setWeekly(!!r.event.recurringId)}}>{r.driver?'🚗 '+r.driver:'Who’s driving?'}</button>
    {open&&<div className="rides-pick" role="group" aria-label={'Who’s driving to '+r.event.title}>
     <div className="rides-chips">
      <button type="button" onClick={()=>pick(r,me)}>{me==='Me'?'Me':me+' (me)'}</button>
      {drivers.map(d=><button type="button" key={d} onClick={()=>pick(r,d)}>{d}</button>)}
      {r.driver&&<button type="button" className="rides-clear" onClick={()=>pick(r,'')}>Nobody yet</button>}
     </div>
     <form className="rides-other" onSubmit={e=>{e.preventDefault();if(other.trim())pick(r,other)}}><input aria-label="Someone else" placeholder="Someone else…" value={other} maxLength={40} onChange={e=>setOther(e.target.value)}/><button type="submit" disabled={!other.trim()}>Set</button></form>
     {r.event.recurringId&&<label className="rides-weekly"><input type="checkbox" checked={weekly} onChange={e=>setWeekly(e.target.checked)}/> Every week from now on</label>}
     <button type="button" className="rides-ask" onClick={()=>ask(r)}>💬 Ask someone to drive</button>
    </div>}
   </li>})}</ul></div>)}
 </section>
}
