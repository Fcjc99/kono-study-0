import {useState} from 'react'
import Modal from './Modal'
import type {AppData,Exam} from '../store/model'
import type {PlannerRepository} from '../store/repository'
import {applyPrep,planPrep,plannedPrep,prepMaterials,type PrepSession} from '../store/testPrep'
import {classTime} from '../store/classSchedule'
import './test-prep.css'

const day=(date:string,today:string)=>{const n=Math.round((Date.parse(date+'T12:00:00')-Date.parse(today+'T12:00:00'))/864e5);return n===0?'Today':n===1?'Tomorrow':new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}
const ICON={make:'✍️',cards:'🃏',practice:'📝',notes:'📒',missed:'🎯'} as const

/** Get ready for a test (rules in store/testPrep): review sessions on the days before it, in free time,
 * each saying what to do with what the class has. Check, untick or move a session's time, then add
 * them; they show on Today and the Planner like any study time. */
export default function TestPrep({data,profileId,exam,today,nowClock,subject,save,close,onMakeSet,onPractice}:{data:AppData;profileId:string;exam:Exam;today:string;nowClock:string;subject?:string;save:PlannerRepository['update'];close:()=>void;onMakeSet:()=>void;onPractice:()=>void}){
 const [sessions,setSessions]=useState<PrepSession[]>(()=>planPrep(data,profileId,exam,today,nowClock))
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const m=prepMaterials(data,profileId,exam,today),already=plannedPrep(data,profileId,exam,today)
 const left=Math.round((Date.parse(exam.due+'T12:00:00')-Date.parse(today+'T12:00:00'))/864e5)
 const picked=sessions.filter(s=>s.include)
 const set=(id:string,patch:Partial<PrepSession>)=>setSessions(list=>list.map(s=>s.id===id?{...s,...patch}:s))
 const add=async()=>{
  if(busy||!picked.length)return;setBusy(true);setError('')
  try{if(await save(d=>applyPrep(d,profileId,exam,sessions,today)))close();else setError('Not saved yet. Check the save status, then try again.')}finally{setBusy(false)}
 }
 const what=m.decks.length?m.decks.reduce((n,d)=>n+d.cards.length,0)+' flashcards'+(m.sets.some(s=>s.practiceTest?.questions?.length)?' and a practice test':''):''
 return <Modal title={'Get ready: '+exam.title} close={close}><div className="test-prep">
  <p className="test-prep-when"><b>{new Date(exam.due+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</b> · {left<=0?'today':left===1?'tomorrow':'in '+left+' days'}{subject?' · '+subject:''}</p>
  <div className="test-prep-kono"><img src={what?'/garden/kono/read.webp':'/garden/kono/question.webp'} alt="" aria-hidden="true" width={56} height={56}/>
   <p>{left<=0?'It’s today! A quick look at your flashcards, then you’ve got this.':what?'You have '+what+(subject?' for '+subject:'')+'. A little each day sticks better than one long night.':'No flashcards'+(subject?' for '+subject:'')+' yet. Make a study set from your notes and every session has something to practise.'}</p></div>
  {!what&&left>0&&<button type="button" className="test-prep-make" onClick={()=>{close();onMakeSet()}}>✍️ Make a study set now</button>}
  {left<=0&&m.cardsDue>0&&<button type="button" className="primary" onClick={()=>{close();onPractice()}}>Practise {m.cardsDue} card{m.cardsDue===1?'':'s'}</button>}
  {already.length>0&&<p className="wb-muted test-prep-already">{already.length} review session{already.length===1?' is':'s are'} already planned. Adding these replaces {already.length===1?'it':'them'}.</p>}
  {sessions.length>0?<ol className="test-prep-list" aria-label="Review sessions">{sessions.map(s=>{const id='prep-'+s.id
   return <li key={s.id} className={s.include?'':'is-off'}>
    <input id={id} type="checkbox" checked={s.include} onChange={e=>set(s.id,{include:e.target.checked})}/>
    <label htmlFor={id}><b>{day(s.date,today)}</b><span><span aria-hidden="true">{ICON[s.step.kind]}</span> {s.step.label}</span></label>
    <span className="test-prep-time"><input type="time" aria-label={'Start time, '+day(s.date,today)} value={s.start} step={900} onChange={e=>{const v=e.target.value;if(!/^\d{2}:\d{2}$/.test(v))return;const len=(Number(s.end.slice(0,2))*60+Number(s.end.slice(3)))-(Number(s.start.slice(0,2))*60+Number(s.start.slice(3))),m2=Math.min(1439,Number(v.slice(0,2))*60+Number(v.slice(3))+len);set(s.id,{start:v,end:String(Math.floor(m2/60)).padStart(2,'0')+':'+String(m2%60).padStart(2,'0')})}}/><small>to {classTime(s.end)}</small></span>
   </li>})}</ol>:left>0&&<p className="wb-muted">No free time before the test was found between 3:30 and 9:30 PM. Add study time on the Planner when you can.</p>}
  {error&&<p role="alert">{error}</p>}
  <div className="wb-toolbar test-prep-actions"><button type="button" onClick={close}>Not now</button>{sessions.length>0&&<button type="button" className="primary" disabled={busy||!picked.length} onClick={()=>void add()}>{busy?'Saving…':'Add '+picked.length+' review session'+(picked.length===1?'':'s')}</button>}</div>
 </div></Modal>
}
