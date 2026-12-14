import {useEffect,useRef,useState} from 'react'
import type {AppData,Exam,Task} from '../store/model'
import type {WeekRecap} from '../store/weekRecap'
import {busiestDay,leftovers,RESET_COINS,resetDays,resetRange,weekLine,whoDoesWhat} from '../store/weeklyReset'
import {classTime} from '../store/classSchedule'
import './weekly-reset.css'

type Step='last'|'left'|'ahead'|'who'|'done'
const dayName=(date:string,style:'short'|'long'='short')=>new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:style})
const dayLabel=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})

/** The weekly reset with KONO (rules in store/weeklyReset): a few short steps in a sheet. Last week at a
 * glance; leftovers, each one Done, moved to a day, or left for later; the week ahead day by day; for a
 * family, who's doing what (and giving the to-dos nobody has yet to someone); then done, with KONO's
 * thank-you coins once a week and a way into Plan my week. Changes save as they're made. */
export default function WeeklyReset({data,profileId,me,today,tasks,exams,recap,family,rewarded,onDone,onMove,onAssign,onFinish,onPlan,close}:{
 data:AppData;profileId:string;me:string;today:string;tasks:Task[];exams:Exam[];recap:WeekRecap|null;family:boolean;rewarded:boolean
 onDone:(id:string)=>void;onMove:(id:string,date:string)=>void;onAssign:(todoId:string,kidId:string)=>void;onFinish:()=>void;onPlan:()=>void;close:()=>void
}){
 const range=resetRange(today),days=resetDays(data,profileId,tasks,exams,range.from)
 const left=leftovers(tasks,range.from),{people,unassigned}=whoDoesWhat(data,profileId,days,me)
 const hasKids=people.length>1
 const steps:Step[]=['last','left','ahead',...(family&&hasKids?['who' as Step]:[]),'done']
 const [already]=useState(rewarded),[step,setStep]=useState<Step>('last'),[later,setLater]=useState<Set<string>>(new Set())
 const at=steps.indexOf(step),head=useRef<HTMLHeadingElement>(null),finished=useRef(false)
 // Each step's heading takes the focus, so a screen reader hears where it is.
 useEffect(()=>{head.current?.focus()},[step])
 useEffect(()=>{if(step==='done'&&!finished.current){finished.current=true;onFinish()}},[step,onFinish])
 const go=(d:number)=>setStep(steps[Math.max(0,Math.min(steps.length-1,at+d))])
 const showing=left.filter(t=>!later.has(t.id))
 const busy=busiestDay(days)
 const say=step==='last'?(recap?recap.assignmentsDone?'You finished '+recap.assignmentsDone+' thing'+(recap.assignmentsDone===1?'':'s')+' last week. KONO is proud of you! 💛':'A quiet week. That’s okay: let’s make this one feel good.':'Let’s get the week sorted, one step at a time.')
  :step==='left'?(left.length?showing.length?'A few things are still open. For each one: done, a day this week, or later.':'All sorted. Nice!':'Nothing left over. A clean slate! ✨')
  :step==='ahead'?weekLine(days)
  :step==='who'?(unassigned.length?'Some to-dos aren’t anyone’s yet. Want to hand them out?':'Everyone knows what they’re doing. 👍')
  :'That’s your week, all set. KONO will cheer you on! 🎉'
 return <div className="weekly-reset">
  <ol className="wr-steps" aria-label={'Step '+(at+1)+' of '+steps.length}>{steps.map((s,i)=><li key={s} className={i<at?'is-past':i===at?'is-now':''} aria-hidden="true"/>)}</ol>
  <div className="wr-kono"><img src={step==='done'?'/garden/kono/excited.webp':step==='left'&&showing.length?'/garden/kono/question.webp':'/garden/kono/happy.webp'} alt="" aria-hidden="true" width={64} height={64}/><p className="wr-bubble" aria-live="polite">{say}</p></div>

  {step==='last'&&<section aria-labelledby="wr-h"><h3 id="wr-h" ref={head} tabIndex={-1}>Last week</h3>
   {recap?<ul className="wr-stats">
    <li><b>{recap.assignmentsDone}</b><span>done</span></li>
    <li><b>{recap.studySessions}</b><span>study session{recap.studySessions===1?'':'s'}</span></li>
    <li><b>{recap.activeDays}/7</b><span>days active</span></li>
    {recap.studyDays>0&&<li><b>🌱 {recap.studyDays}</b><span>study day{recap.studyDays===1?'':'s'} in all</span></li>}
   </ul>:<p className="wb-muted">Nothing to look back on yet.</p>}
  </section>}

  {step==='left'&&<section aria-labelledby="wr-h"><h3 id="wr-h" ref={head} tabIndex={-1}>Leftovers {left.length>0&&<small>{showing.length} to sort</small>}</h3>
   {showing.length>0?<ul className="wr-list">{showing.map(t=><li key={t.id}>
    <div><b>{t.title}</b><small>was due {dayLabel(t.due)}</small></div>
    <div className="wr-actions">
     <button type="button" className="primary" onClick={()=>onDone(t.id)} aria-label={'Done: '+t.title}>✓ Done</button>
     <select aria-label={'Move “'+t.title+'” to'} value="" onChange={e=>{if(e.target.value)onMove(t.id,e.target.value)}}><option value="">Move to…</option>{days.map(d=><option key={d.date} value={d.date}>{dayLabel(d.date)}</option>)}</select>
     <button type="button" onClick={()=>setLater(s=>new Set(s).add(t.id))} aria-label={'Later: '+t.title}>Later</button>
    </div>
   </li>)}</ul>:<p className="wr-empty">✓ Nothing left over</p>}
  </section>}

  {step==='ahead'&&<section aria-labelledby="wr-h"><h3 id="wr-h" ref={head} tabIndex={-1}>{range.label} <small>{dayLabel(range.from)} – {dayLabel(range.to)}</small></h3>
   <ol className="wr-days">{days.map(d=>{const n=d.events.length+d.due.length+d.tests.length+d.todos.length
    return <li key={d.date} className={(busy?.date===d.date?'is-busy ':'')+(n?'':'is-free')}>
     <span className="wr-day"><b>{dayName(d.date)}</b>{new Date(d.date+'T12:00:00').getDate()}</span>
     <span className="wr-what">{n===0?<em>Free</em>:<>
      {d.events.slice(0,3).map(e=><span key={e.id} className="wr-chip is-event">{e.time?classTime(e.time).replace(':00','')+' ':''}{e.title}</span>)}{d.events.length>3&&<span className="wr-chip">+{d.events.length-3}</span>}
      {d.tests.map(e=><span key={e.id} className="wr-chip is-test">📝 {e.title}</span>)}
      {d.due.length>0&&<span className="wr-chip is-due">📌 {d.due.length} due</span>}
      {d.todos.length>0&&<span className="wr-chip is-todo">✔ {d.todos.length} to-do{d.todos.length===1?'':'s'}</span>}
     </>}</span>
     {busy?.date===d.date&&<span className="wr-flag">Busiest</span>}
    </li>})}</ol>
  </section>}

  {step==='who'&&<section aria-labelledby="wr-h"><h3 id="wr-h" ref={head} tabIndex={-1}>Who’s doing what</h3>
   <ul className="wr-people">{people.map(p=><li key={p.id||'me'} style={{'--p':p.color} as React.CSSProperties}><i aria-hidden="true">{p.name.slice(0,1).toUpperCase()}</i><b>{p.name}</b><small>{p.events||p.todos?[p.events?p.events+' event'+(p.events===1?'':'s'):'',p.todos?p.todos+' to-do'+(p.todos===1?'':'s'):''].filter(Boolean).join(' · '):'Free week'}</small></li>)}</ul>
   {unassigned.length>0&&<><h4>Not anyone’s yet</h4><ul className="wr-list">{unassigned.map(t=><li key={t.id}><div><b>{t.title}</b></div>
    <div className="wr-actions"><select aria-label={'Give “'+t.title+'” to'} value="" onChange={e=>{if(e.target.value)onAssign(t.id,e.target.value)}}><option value="">Give to…</option>{people.filter(p=>p.id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div></li>)}</ul></>}
  </section>}

  {step==='done'&&<section aria-labelledby="wr-h" className="wr-done"><h3 id="wr-h" ref={head} tabIndex={-1}>All set for the week! 🎉</h3>
   {already?<p className="wr-coins">You already had this week’s thank-you coins. 🪙</p>:<p className="wr-coins">Thank-you from KONO: <b>+{RESET_COINS} 🪙</b></p>}
   {!family&&<button type="button" className="primary" onClick={onPlan}>✨ Plan study time</button>}
  </section>}

  <div className="wr-nav">
   {at>0&&step!=='done'?<button type="button" onClick={()=>go(-1)}>Back</button>:<span/>}
   {step==='done'?<button type="button" className="primary" onClick={close}>Finish</button>:<button type="button" className="primary" onClick={()=>go(1)}>{steps[at+1]==='done'?'Finish up':'Next'}</button>}
  </div>
 </div>
}
