import type {Exam,Task} from '../store/model'
import type {KonoMood} from '../store/konoMood'
import {addDays} from '../store/studyScheduler'
import {taskMinutes,type FreeWindow} from '../store/upNext'
import {classTime} from '../store/classSchedule'
import './today.css'
import {poseSheet,type LookId} from '../store/konoLooks'
import Icon from './Icon'
import type {ComponentType} from 'react'
import type {HangTag,HeroProps} from '../themes/heroTypes'
import type {TrailStop} from './TodayTrail'
import type {Skin} from '../themes/skins'
import {lazyPanel} from '../lazyPanel'
/** How far a task's plant has grown: a sprout, then taller with its steps (store: subtasks). In bloom once it's done. */
const growth=(steps:Task['subtasks'])=>{const n=steps?.filter(s=>s.done).length??0;return !n?0:n*2<steps!.length?1:2}
/** Today's stepping stones, in a file of their own; the water holds their place while they load. */
const TodayTrail=lazyPanel(()=>import('./TodayTrail'),<div style={{height:118}}/>)
/** Each theme's own Today hero, loaded only when that theme is on (nothing shows while it loads, a moment at most). */
const HEROES:Record<Skin,ComponentType<HeroProps>>={
 sakura:lazyPanel(()=>import('./SakuraHero'),null),
 starry:lazyPanel(()=>import('../themes/StarryHero'),null),
 matcha:lazyPanel(()=>import('../themes/MatchaHero'),null),
 honey:lazyPanel(()=>import('../themes/HoneyHero'),null),
 stone:lazyPanel(()=>import('../themes/StoneHero'),null),
 berry:lazyPanel(()=>import('../themes/BerryHero'),null),
 ocean:lazyPanel(()=>import('../themes/OceanHero'),null),
}

const niceDate=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})
const dueLabel=(due:string,today:string)=>due===today?'due today':due===addDays(today,1)?'due tomorrow':'due '+niceDate(due)

/** The top of Today: KONO in one line (how it's doing, your coins; tapping it opens KONO's page), then the one
 * thing to do next, with Focus (a full-screen timer) and Done. When work is late, the Overdue card is Up next
 * (passed in as `overdue`), so lateness is said once. */
/** The first step of a task not done yet, if it has steps. */
const firstOpenStep=(t:Task)=>t.subtasks?.find(s=>!s.done)?.title
/** "When?" choices for later today: the next few round hours, from the coming hour up to 9 PM. */
function startTimes(hour:number):[string,string][]{
 const out:[string,string][]=[]
 for(let h=Math.max(hour+1,7);h<=21&&out.length<4;h++)out.push([String(h).padStart(2,'0')+':00',(h%12||12)+(h<12?' AM':' PM')])
 return out
}
export default function TodayTop({name,hour,mood,lateCount,coins,coinLabel,showKono,onKono,onTown,overdue,next,free=null,firstStep=null,family=null,review=null,subjectName,today,onFocus,onStudy,onDone,onPlan,onSteps,day,skin,look=null,tags=[],trail=[],bud=5}:{trail?:TrailStop[];bud?:number;
 /** KONO's color */
 look?:LookId|null
 /** A theme that builds the hero its own way (Sakura: a branch with today's things hanging as tags). */
 skin?:Skin;tags?:HangTag[]
 /** Today at a glance, for the hero: what's due today and how much of it is done, and the next test. */
 day?:{due:number;done:number;test:{title:string;days:number}|null}
 name:string;hour:number;mood:KonoMood;lateCount:number;coins:number;coinLabel:string;showKono:boolean;onKono:()=>void;onTown:()=>void
 overdue:React.ReactNode;next:{task?:Task;exam?:Exam}|null
 /** Free time before the next event or class today (store/upNext › freeWindow), if any. */
 free?:FreeWindow|null
 /** A new plan's next step, in place of "All caught up": add your classes, then your first assignment. */
 /** A parent's family card (the day's rides), under the hero; it stands in for "All caught up". */
 family?:React.ReactNode
 /** A review session for a test planned for now or later today (components/TestPrep): what to do, Start (opens
  * the flashcards, the practice test or a focus session) and Done. It leads when nothing is due today. */
 review?:{test:string;time?:string;step:string;startLabel:string;onStart:()=>void;onDone:()=>void}|null
 firstStep?:{kind:'classes'|'homework';onAction:()=>void;onPhoto?:()=>void}|null;subjectName:(id:string)=>string;today:string
 onFocus:(taskId:string,minutes?:number)=>void;onStudy:(label:string)=>void;onDone:(id:string)=>void
 /** Start helpers (getting started is the hard part): pick a time for it today ("When?"), and open it to
  * break it into steps. With steps, the first one not done shows on the card. */
 onPlan?:(taskId:string,time:string)=>void;onSteps?:(taskId:string)=>void
}){
 const hello=hour<5?'Hi':hour<12?'Good morning':hour<17?'Good afternoon':'Good evening'
 const line=lateCount?(lateCount===1?'One thing in the catch-up pile. Whenever you’re ready.':lateCount+' things in the catch-up pile. One at a time, KONO’s with you.'):mood.line
 const t=next?.task,e=next?.exam
 const Hero=skin?HEROES[skin]:undefined
 return <div className="today-top">
  {showKono&&Hero&&<Hero today={today} tags={tags} hello={hello+(name?', '+name:'')} line={line} pose={mood.pose} onKono={onKono} coins={coins} coinLabel={coinLabel} onTown={onTown} progress={day}/>}
  {showKono&&!Hero&&<section className="today-kono today-hero" aria-label="KONO">
   {/* The day itself, big, over a sky that follows the hour; KONO on its island says how it's going; then the day in a
       few numbers, out on the water. */}
   <i className="th-sky" aria-hidden="true"><i/><i/><i/></i>
   <div className="today-hero-head">
    <p className="today-hero-date"><small>{new Date(today+'T12:00:00').toLocaleDateString(undefined,{weekday:'long'})}</small><strong>{new Date(today+'T12:00:00').toLocaleDateString(undefined,{month:'long',day:'numeric'})}</strong></p>
    {day&&day.due>0&&<span className="today-hero-ring" role="img" aria-label={day.done+' of '+day.due+' due today done'} style={{'--p':Math.round(day.done/day.due*100)} as React.CSSProperties}><b>{day.done}<small>/{day.due}</small></b><i>done</i></span>}
   </div>
   <div className="today-hero-kono">
    <p><b>{hello}{name?', '+name:''}.</b> {line}</p>
    <button type="button" className={'today-kono-face is-'+mood.id} aria-label="Visit KONO’s island" onClick={onKono}><span><img src="/landing/home-island.webp" alt="" width={410} height={279}/><i style={look?{backgroundImage:`url(${poseSheet(look)})`}:undefined}/></span></button>
   </div>
   <i className="th-sea" aria-hidden="true"/>
   <ul className="today-hero-stats" aria-label="Today at a glance">
    {day&&<li className={day.due-day.done?'is-due':''}><b>{Math.max(0,day.due-day.done)}</b> due today</li>}
    {lateCount>0&&<li className="is-late"><b>{lateCount}</b> to catch up</li>}
    {day?.test&&<li className="is-test"><b>{day.test.days<=0?'Today':day.test.days===1?'1 day':day.test.days+' days'}</b> to {day.test.title}</li>}
    <li className="is-coins"><button type="button" className="today-coins" aria-label={coinLabel} onClick={onTown}><span aria-hidden="true">🪙</span> {Math.max(0,coins).toLocaleString()}</button></li>
   </ul>
  </section>}
  {showKono&&trail.length>0&&<TodayTrail stops={trail} day={today} look={look}/>}
  {family}
  {overdue??(review&&(!t||t.due>today)?<section className="up-next is-review" aria-label="Up next">
   <h2 className="up-next-tag">Review for a test{review.time?' · '+classTime(review.time).replace(':00',''):''}</h2>
   <h3>{review.test}</h3>
   <p>{review.step}</p>
   <div className="up-next-actions"><button type="button" className="up-next-focus" onClick={review.onStart}>{review.startLabel}</button><button type="button" className="up-next-done" aria-label={'Done: review for '+review.test} onClick={review.onDone}>✓ Done</button></div>
  </section>:t?<section className="up-next" aria-label="Up next">
   <i className="quest-plant" key={t.id} aria-hidden="true" style={{'--k':bud,'--g':growth(t.subtasks)} as React.CSSProperties}/>
   <h2 className="up-next-tag">Up next{t.subjectId&&subjectName(t.subjectId)?' · '+subjectName(t.subjectId):''} · {dueLabel(t.due,today)}{t.plannedTime?' · '+classTime(t.plannedTime):''}</h2>
   <h3>{t.title||'Untitled'}</h3>
   {free&&<p className="up-next-free">⏱ {free.minutes>=60?Math.floor(free.minutes/60)+' h'+(free.minutes%60?' '+free.minutes%60+' min':''):free.minutes+' min'} until {free.until.title} ({classTime(free.until.time).replace(':00','')}){taskMinutes(t)<=free.minutes?' · this fits':''}</p>}
   {t.notes&&<p>{t.notes.replace(/<[^>]*>/g,'').slice(0,140)}</p>}
   {firstOpenStep(t)&&<p className="up-next-step">👣 First step: <strong>{firstOpenStep(t)}</strong></p>}
   <div className="up-next-actions"><button type="button" className="up-next-focus" aria-label={'Focus on: '+t.title} onClick={()=>onFocus(t.id,free?Math.min(taskMinutes(t),free.minutes):t.estimatedMinutes)}>▶ Focus {free?Math.min(taskMinutes(t),free.minutes):taskMinutes(t)} min</button><button type="button" className="up-next-done" aria-label={'Done: '+t.title} onClick={()=>onDone(t.id)}>✓ Done</button></div>
   <div className="up-next-starters" role="group" aria-label="Get started">
    <button type="button" onClick={()=>onFocus(t.id,5)} aria-label={'Just 5 minutes on: '+t.title}><Icon name="clock" className="btn-glyph"/>Just 5 min</button>
    {onPlan&&startTimes(hour).length>0&&<details className="up-next-when"><summary><Icon name="planner" className="btn-glyph"/>When?</summary><div>{startTimes(hour).map(([time,label])=><button type="button" key={time} onClick={e=>{(e.currentTarget.closest('details') as HTMLDetailsElement|null)?.removeAttribute('open');onPlan(t.id,time)}}>{label}</button>)}</div></details>}
    {onSteps&&!t.subtasks?.length&&<button type="button" onClick={()=>onSteps(t.id)}><Icon name="sets" className="btn-glyph"/>Break into steps</button>}
   </div>
  </section>:e?<section className="up-next" aria-label="Up next">
   <h2 className="up-next-tag">Coming up · {e.subjectId&&subjectName(e.subjectId)?subjectName(e.subjectId)+' · ':''}{dueLabel(e.due,today)}</h2>
   <h3>Study for {e.title||'your test'}</h3>
   <div className="up-next-actions"><button type="button" className="up-next-focus" onClick={()=>onStudy('Study for '+(e.title||'your test'))}>▶ Study 25 min</button></div>
  </section>:firstStep?<section className="up-next is-clear is-first-step" aria-label="Up next">
   <h2 className="up-next-tag">First step</h2>
   {firstStep.kind==='classes'?<><h3>Add your classes</h3><p>Pick your school and upload a photo or PDF of your schedule. KONO reads it and puts every class on your calendar.</p></>
    :<><h3>Add your first assignment</h3><p>Just type it, like “math worksheet due fri” or “bio test next wed”. KONO fills in the class and the day.</p></>}
   <div className="up-next-actions"><button type="button" className="up-next-focus" onClick={firstStep.onAction}>{firstStep.kind==='classes'?'＋ Add my classes':'＋ Add an assignment'}</button>{firstStep.kind==='homework'&&firstStep.onPhoto&&<button type="button" className="up-next-done" onClick={firstStep.onPhoto}>📸 From a syllabus</button>}</div>
  </section>:family?null:<section className="up-next is-clear" aria-label="Up next"><h2 className="up-next-tag">Up next</h2><h3>All caught up</h3><p>Nothing due this week. Add something with ＋, or enjoy the break.</p><div className="up-next-actions"><button type="button" className="up-next-focus" onClick={()=>onStudy('Study time')}>▶ Focus anyway</button></div></section>)}
 </div>
}

/** Today's "Then": the next few things after Up next (store/upNext thenList), each with a tick to finish it and
 * ▶ to focus on it, or Study for a test. Beside Up next on a wide screen, under it on a phone. */
export function TodayThen({items,today,subjectName,onFocus,onStudy,onDone}:{
 items:{task?:Task;exam?:Exam}[];today:string;subjectName:(id:string)=>string
 onFocus:(taskId:string,minutes?:number)=>void;onStudy:(label:string)=>void;onDone:(id:string)=>void
}){
 if(!items.length)return null
 return <section className="wb-panel today-then" aria-label="Then">
   <h2>Then</h2>
   <ul>{items.map(i=>i.task?<li key={i.task.id}>
    <button type="button" className="today-then-tick" aria-label={'Done: '+i.task.title} onClick={()=>onDone(i.task!.id)}/>
    <div><b>{i.task.title||'Untitled'}</b><small>{dueLabel(i.task.due,today)}{i.task.subjectId&&subjectName(i.task.subjectId)?' · '+subjectName(i.task.subjectId):''}{i.task.plannedTime?' · '+i.task.plannedTime:''}</small></div>
    <button type="button" className="today-then-go" aria-label={'Focus on: '+i.task.title} onClick={()=>onFocus(i.task!.id,i.task!.estimatedMinutes)}>▶</button>
   </li>:<li key={i.exam!.id}>
    <span className="today-then-icon"><Icon name="tests" size={22}/></span>
    <div><b>{i.exam!.title||'Test'}</b><small>{dueLabel(i.exam!.due,today)}{i.exam!.subjectId&&subjectName(i.exam!.subjectId)?' · '+subjectName(i.exam!.subjectId):''}</small></div>
    <button type="button" className="today-then-study" onClick={()=>onStudy('Study for '+(i.exam!.title||'your test'))}>Study 25m</button>
   </li>)}</ul>
  </section>
}
