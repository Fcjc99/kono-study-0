import {useState} from 'react'
import type {AppData} from '../store/model'
import type {PlannerRepository} from '../store/repository'
import {applyChanges,readChanges,type Change} from '../store/scheduleChanges'
import {classTime} from '../store/classSchedule'

const day=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})

/** Paste a coach's message (rules in store/scheduleChanges): what it cancels or moves, each to check, then
 * Apply. Lines it couldn't match to one practice or game are shown, so nothing is missed or guessed. */
export default function CoachMessage({data,profileId,today,kidId,kidName,save}:{data:AppData;profileId:string;today:string;kidId?:string;kidName?:string;save:PlannerRepository['update']}){
 const [text,setText]=useState(''),[off,setOff]=useState<Set<string>>(new Set()),[busy,setBusy]=useState(false),[status,setStatus]=useState('')
 const {changes,unmatched}=text.trim()?readChanges(data,profileId,text,today,kidId):{changes:[] as Change[],unmatched:[] as string[]}
 const picked=changes.filter(c=>!off.has(c.event.id))
 const apply=async()=>{
  if(busy||!picked.length)return;setBusy(true)
  try{const ok=await save(d=>applyChanges(d,picked));if(ok){const gone=picked.filter(c=>c.kind==='cancel').length,moved=picked.length-gone;setStatus('Done: '+[gone&&gone+' cancelled',moved&&moved+' moved'].filter(Boolean).join(', ')+'.');setText('');setOff(new Set())}else setStatus('Not saved yet. Check the save status, then try again.')}finally{setBusy(false)}
 }
 const when=(c:Change)=>day(c.event.date)+(c.event.time?' · '+classTime(c.event.time):'')
 const to=(c:Change)=>[c.to?.date&&day(c.to.date),c.to?.time&&classTime(c.to.time),c.to?.place&&'📍 '+c.to.place].filter(Boolean).join(' · ')
 return <div className="coach-message">
  <label>Paste a message from the coach<textarea rows={4} maxLength={5000} value={text} onChange={e=>{setText(e.target.value);setOff(new Set());setStatus('')}} placeholder={'Practice is cancelled Tuesday.\nSaturday’s game moved to Sunday at 11, Field 2.'}/></label>
  {changes.length>0&&<ul className="coach-changes" aria-label="Changes KONO found">{changes.map(c=>{const id='coach-'+c.event.id
   return <li key={c.event.id} className={'is-'+c.kind}><input id={id} type="checkbox" checked={!off.has(c.event.id)} onChange={e=>setOff(s=>{const n=new Set(s);if(e.target.checked)n.delete(c.event.id);else n.add(c.event.id);return n})}/>
    <label htmlFor={id}><b>{c.kind==='cancel'?'Cancel':'Move'}: {c.event.title}</b><small>{when(c)}{c.kind==='move'&&<> → <b>{to(c)}</b></>}</small></label></li>})}</ul>}
  {unmatched.length>0&&<div className="coach-unmatched"><p className="wb-muted">KONO couldn’t tell which {kidName?kidName+'’s ':''}practice or game {unmatched.length===1?'this means':'these mean'}. Change {unmatched.length===1?'it':'them'} on the Planner:</p><ul>{unmatched.map(l=><li key={l}>“{l}”</li>)}</ul></div>}
  {text.trim()&&!changes.length&&!unmatched.length&&<p className="wb-muted">Nothing cancelled or moved in this message.</p>}
  {changes.length>0&&<button type="button" className="primary" disabled={busy||!picked.length} onClick={()=>void apply()}>{busy?'Saving…':'Apply '+picked.length+' change'+(picked.length===1?'':'s')}</button>}
  {status&&<p role="status">{status}</p>}
 </div>
}
