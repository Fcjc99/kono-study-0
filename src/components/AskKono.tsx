import {useEffect,useState} from 'react'
import type {AppData} from '../store/model'
import {answer,readQuestion,type KonoAnswer,type KonoQuestion} from '../store/askKono'
import {useSpeechToText} from '../hooks/useSpeechToText'
import {parseQuickAdd} from '../store/quickAdd'
import {addSummary,addText,wantsAdd,type KonoAdd,type KonoAdder} from '../store/konoAdd'

/** Sanctuary › KONO today › "Ask KONO": KONO asks what you want to know (today, tomorrow, this week,
 * or when something is due) and answers on screen. Ask by tapping, typing or the microphone. KONO
 * doesn't talk back for now (store/konoVoice.ts is kept for if it does again). */
export default function AskKono({data,today,name,pose,onClose,adder,startAdding=false}:{data:AppData;today:string;name:string;pose:string;onClose:()=>void;adder?:KonoAdder;startAdding?:boolean}){
 const toAdd=adder?(text:string):KonoAdd|null=>{if(!text.trim())return null;const g=parseQuickAdd(text,adder.subjects,today,adder.people);if(!g.title.trim())return null;return {summary:addSummary(g,adder.people),add:()=>adder.save(g),edit:()=>adder.edit(text)}}:undefined
 const greeting='Hi'+(name?' '+name:'')+'! Ask me something, or tell me something to add.'
 const [pending,setPending]=useState<KonoAdd|null>(null),[adding,setAdding]=useState(startAdding&&!!adder),[addDraft,setAddDraft]=useState('')
 const [reply,setReply]=useState<KonoAnswer|null>(null),[typing,setTyping]=useState(false),[text,setText]=useState(''),[heard,setHeard]=useState('')
 const ask=(question:KonoQuestion,said?:string)=>{
  setHeard(said??'')
  const result=answer(data,question,today)
  const shown=result??{title:'Hmm…',lines:['Try “today”, “tomorrow”, “this week”, or “when is my essay due”.'],speech:'I didn’t catch that. You can ask about today, tomorrow, this week, or when something is due.'}
  setReply(shown)
 }
 // Something to add: KONO says back what it understood, and Add saves it.
 const offerAdd=(text:string,said?:string)=>{
  const what=toAdd?.(addText(text))
  setHeard(said??'')
  if(!what){setPending(null);setReply({title:'Hmm…',lines:['Say what and when, like “soccer practice Tuesday at 4” or “math test Friday”.'],speech:''});return}
  setPending(what);setReply({title:'Add this?',lines:[what.summary],speech:''})
 }
 const heardIt=(said:string)=>{if(toAdd&&(adding||wantsAdd(said)))offerAdd(said,said);else{setPending(null);ask(readQuestion(said),said)}}
 const {listening,error,toggle,supported}=useSpeechToText(heardIt)
 const submit=()=>{if(!text.trim())return;setPending(null);const q=readQuestion(text);ask(q.kind==='unknown'?{kind:'due',query:text}:q,text);setText('')}
 // Escape closes it, like every other panel.
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();onClose()}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[onClose])
 return <div className="ask-kono" role="dialog" aria-label="Ask KONO">
  <div className="ask-kono-head"><img src={pose} alt=""/><p className="ask-kono-bubble">{reply?<><strong>{reply.title}</strong>{reply.lines.map((l,i)=><span key={i}>{l}</span>)}</>:greeting}</p></div>
  {heard&&<p className="ask-kono-heard">You said: “{heard}”</p>}
  {pending&&<div className="wb-toolbar ask-kono-confirm"><button type="button" className="primary" onClick={()=>{pending.add();setPending(null);setAddDraft('');setReply({title:'Added! ✨',lines:['It’s on your plan. Anything else?'],speech:''})}}>✓ Add it</button><button type="button" onClick={()=>{pending.edit();setPending(null);onClose()}}>Change…</button></div>}
  <div className="ask-kono-choices" role="group" aria-label="Ask about">
   {toAdd&&<button type="button" aria-pressed={adding} onClick={()=>{setAdding(!adding);setTyping(false)}}>➕ Add something</button>}
   <button type="button" onClick={()=>ask({kind:'today'})}>📅 Today’s schedule</button>
   <button type="button" onClick={()=>ask({kind:'tomorrow'})}>🌙 Tomorrow</button>
   <button type="button" onClick={()=>ask({kind:'week'})}>🗓️ This week</button>
   <button type="button" aria-pressed={typing} onClick={()=>{setTyping(!typing);setAdding(false)}}>⏰ When is something due?</button>
  </div>
  {typing&&<form className="ask-kono-type" onSubmit={e=>{e.preventDefault();submit()}}><label>What’s it called?<input value={text} onChange={e=>setText(e.target.value)} placeholder="bio essay, math test…" autoFocus enterKeyHint="search"/></label><button type="submit" className="primary" disabled={!text.trim()}>Ask</button></form>}
  {adding&&<form className="ask-kono-type" onSubmit={e=>{e.preventDefault();if(addDraft.trim())offerAdd(addDraft)}}><label>What should KONO add?<input value={addDraft} onChange={e=>setAddDraft(e.target.value)} placeholder="soccer practice tue 4pm, math test friday…" autoFocus enterKeyHint="done"/></label><button type="submit" className="primary" disabled={!addDraft.trim()}>Next</button></form>}
  <div className="wb-toolbar ask-kono-foot">
   {supported&&<button type="button" className={'ask-kono-mic'+(listening?' is-listening':'')} aria-pressed={listening} onClick={toggle}>{listening?'Listening…':adding?'🎤 Say it':'🎤 Talk to KONO'}</button>}
   <button type="button" onClick={onClose}>Close</button>
  </div>
  {error&&<p role="alert">{error}</p>}
 </div>
}
