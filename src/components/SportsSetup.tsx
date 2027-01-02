import {useEffect,useMemo,useRef,useState} from 'react'
import {dateLabel} from '../workspaceShared'
import {useDraftState} from '../hooks/useDraftState'
import {localDate,matchOutcome,type AppData,type MatchResult} from '../store/model'
import {addWeeklyClass,weeklyClassDates,weeklyConflicts,type WeeklyClassInput} from '../store/weeklyClass'
import {addDays} from '../store/studyScheduler'
import type {PlannerRepository} from '../store/repository'
import WeekdayPicker from './WeekdayPicker'
import {planGames,readGames,saveGames,type Game,type GamePlan} from '../store/gameSchedule'
import {classTime} from '../store/classSchedule'
import {useAiHelper} from '../hooks/useAiHelper'
import './sports-setup.css'
import DropZone from './DropZone'
import TimeField from './TimeField'

/** suggestSchedule() keeps a trailing HOME/AWAY word in the title (see cleanTitle) rather than
 * discarding it — this pulls it back out to render as its own unmissable badge instead of a word
 * a student could skim past inside a long opponent name. */
const homeAwayOf=(title:string):'HOME'|'AWAY'|null=>{
 const match=title.match(/\b(HOME|AWAY)$/)
 return match?match[1] as 'HOME'|'AWAY':/ vs /.test(title)?'HOME':/ @ /.test(title)?'AWAY':null
}

export default function SportsSetup({data,save,draftKey}:{data:AppData;save:PlannerRepository['update'];draftKey:string}){
 const [tab,setTab]=useDraftState(draftKey+':tab','practice')
 const [sport,setSport]=useDraftState(draftKey+':sport','')
 // Parent mode: whose team this is, so every practice and game is tagged with that kid.
 const kids=data.settings.parentMode===true?data.kids.filter(k=>k.profileId===data.activeProfileId):[]
 const [kidPick,setKidPick]=useDraftState(draftKey+':kid','')
 const kidId=kids.some(k=>k.id===kidPick)?kidPick:undefined
 return <section className="wb-panel school-setup"><div className="wb-section-head"><div><small>YOUR SPORTS SCHEDULE</small><h2>Sports</h2></div></div>
 <p>Practices that repeat each week, and the game schedule.</p>
 <label>What sport?<input placeholder="Soccer, Track, Swim…" maxLength={200} value={sport} onChange={e=>setSport(e.target.value)}/></label>
 {kids.length>0&&<label>Whose team?<select value={kidId??''} onChange={e=>setKidPick(e.target.value)}><option value="">Everyone / not one kid</option>{kids.map(k=><option key={k.id} value={k.id}>{k.emoji?k.emoji+' ':''}{k.name}</option>)}</select></label>}
 <p className="wb-muted">Does the team use an app like TeamSnap or GameChanger? Use <strong>A calendar link</strong> instead, and games and practice changes come in by themselves.</p>
 <div className="wb-toolbar" role="group" aria-label="Sports setup sections">{[['practice','Practices'],['games','Games']].map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
 <div hidden={tab!=='practice'}><SportsPractice data={data} save={save} draftKey={draftKey+':practice'} sport={sport} kidId={kidId}/></div>
 <div hidden={tab!=='games'}><SportsGames data={data} save={save} draftKey={draftKey+':games'} sport={sport} kidId={kidId}/></div>
 </section>
}

function SportsPractice({data,save,draftKey,sport,kidId}:{data:AppData;save:PlannerRepository['update'];draftKey:string;sport:string;kidId?:string}){
 const profile=data.profiles.find(p=>p.id===data.activeProfileId)!
 const initial:WeeklyClassInput={title:sport.trim()||'Practice',subjectId:'',activity:true,location:'',weekdays:[],start:'15:30',end:'17:00',first:localDate(),last:profile.end<=localDate()?addDays(localDate(),182):profile.end,blockKind:'hobby',category:'sports'}
 const [input,setInput]=useDraftState(draftKey,initial),[allow,setAllow]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const change=(patch:Partial<WeeklyClassInput>)=>{setInput({...input,...patch});setAllow(false);setMessage('')}
 let dates:string[]=[],conflicts:string[]=[]
 try{dates=weeklyClassDates(input);conflicts=weeklyConflicts(data,input)}catch{/* Validation is shown on submit, not before the student starts. */}
 const submit=async()=>{if(busy)return;setBusy(true);setMessage('');try{const ok=await save(d=>addWeeklyClass(d,data.activeProfileId,{...input,kidId,blockKind:'hobby',category:'sports'},allow));if(ok){setInput({...input,weekdays:[]});setAllow(false);setMessage('Added to Calendar, Planner and Today. Add another day and time for a different practice schedule.')}else setMessage('Not saved yet. Your draft is still here.')}catch(e){setMessage(e instanceof Error?e.message:'Could not save practice schedule.')}finally{setBusy(false)}}
 return <form className="wb-panel school-setup" onSubmit={e=>{e.preventDefault();void submit()}}><fieldset disabled={busy}><h3>Recurring practices</h3><p>Name your team or sport, then set the days and times practice repeats. Add several entries if practice times change during the season.</p>
 <label>Team / practice name<input placeholder="Soccer practice" required maxLength={200} value={input.title} onChange={e=>change({title:e.target.value})}/></label>
 <WeekdayPicker weekdays={input.weekdays} onChange={weekdays=>change({weekdays})} label="Repeat on weekdays"/>
 <div className="wb-form-grid"><label>Starts at<TimeField required value={input.start} onChange={v=>change({start:v})}/></label><label>Ends at<TimeField required value={input.end} after={input.start||undefined} onChange={v=>change({end:v})}/></label><label>From date<input required type="date" value={input.first} onInput={e=>change({first:e.currentTarget.value})}/></label><label>Through date<input required type="date" value={input.last} onInput={e=>change({last:e.currentTarget.value})}/></label></div><label>Field / rink / location (optional)<input maxLength={200} value={input.location} onChange={e=>change({location:e.target.value})}/></label>
 {!!dates.length&&<p className="school-day-label">{dates.length} practices from {dateLabel(dates[0])} to {dateLabel(dates.at(-1)!)}</p>}
 {!!conflicts.length&&<div role="alert"><p>{conflicts.length} overlapping sessions. First conflicts:</p><ul>{conflicts.slice(0,3).map((x,i)=><li key={i}>{x}</li>)}</ul><label className="wb-check"><input type="checkbox" checked={allow} onChange={e=>setAllow(e.target.checked)}/>I reviewed these overlaps; keep both entries.</label></div>}
 <button type="submit" className="primary" disabled={!!conflicts.length&&!allow}>{busy?'Saving…':'Add to my calendar'}</button>{message&&<p role="status">{message}</p>}</fieldset></form>
}

function SportsGames({data,save,draftKey,sport,kidId}:{data:AppData;save:PlannerRepository['update'];draftKey:string;sport:string;kidId?:string}){
 const profile=data.profiles.find(p=>p.id===data.activeProfileId)!,today=localDate()
 const kid=kidId?data.kids.find(k=>k.id===kidId):undefined
 const [text,setText]=useDraftState(draftKey+':text',''),[team,setTeam]=useDraftState(draftKey+':team',''),[minutes,setMinutes]=useDraftState(draftKey+':minutes',60)
 const [order,setOrder]=useState<'mdy'|'dmy'>('mdy'),[choice,setChoice]=useState<Record<string,boolean>>({})
 const [busy,setBusy]=useState(false),[reading,setReading]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('')
 const active=useRef<AbortController|null>(null),mounted=useRef(true),{provider,apiKey,ready}=useAiHelper(profile.id)
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;active.current?.abort()}},[])
 const read=async(file:File)=>{
  if(busy)return;setBusy(true);setReading(true);setError('');setStatus('Reading your schedule…');const controller=new AbortController();active.current=controller
  const timeout=window.setTimeout(()=>controller.abort(),180000)
  try{
   const isPdf=file.type==='application/pdf'||file.name.toLowerCase().endsWith('.pdf')
   const reader=await import('../store/readSchedulePdf')
   // KONO's AI first: it reads any layout (a grid of team numbers, a phone photo). Without it, or if it
   // fails, the text is read on this device.
   if(ready){
    try{
     setStatus('KONO is reading the schedule…')
     const pictures=isPdf?(await Promise.all([1,2].map(n=>reader.pdfPageImage(file,true,n)))).filter(Boolean) as {base64:string;mimeType:string}[]:[{base64:await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]??'');r.onerror=()=>reject(new Error('Could not read that photo.'));r.readAsDataURL(file)}),mimeType:file.type||'image/jpeg'}]
     const {readGamesWithAi}=await import('../store/gameScheduleAi')
     const lines=await readGamesWithAi(pictures,provider,apiKey,today)
     if(!mounted.current)return;setText(lines);setChoice({});setStatus('');return
    }catch(e){if(controller.signal.aborted||!mounted.current)throw e;setStatus((e instanceof Error?e.message+' ':'')+'Reading it on this device instead…')}
   }
   const result=isPdf?await reader.readSchedulePdf(file,1,5,controller.signal,m=>{if(mounted.current)setStatus(m)}):await reader.readSchedulePhoto(file,controller.signal,m=>{if(mounted.current)setStatus(m)})
   if(!mounted.current)return;setText(result);setChoice({});setStatus('')
  }catch(e){if(mounted.current){setStatus('');setError(controller.signal.aborted?'Reading stopped. Try a clearer photo or fewer PDF pages.':e instanceof Error?e.message:'Could not read this file. Try a clearer scan or photo, or paste the schedule.')}}finally{clearTimeout(timeout);if(mounted.current){setBusy(false);setReading(false)}active.current=null}
 }
 const found=useMemo(()=>readGames(text,{team,order,today}),[text,team,order,today])
 const plans=planGames(data,profile.id,found.games,kidId)
 const key=(g:Game)=>g.date+(g.time??'')+g.opponent
 const on=(p:GamePlan)=>choice[key(p.game)]??(p.status!=='same'&&p.game.date>=today)
 const picked=plans.filter(on),adding=picked.filter(p=>p.status==='new').length,moving=picked.filter(p=>p.status==='moved').length
 const whose=kid?kid.name+'’s':'your'
 const commit=async()=>{
  if(busy||!picked.length)return;setBusy(true);setError('')
  try{const saved=await save(d=>saveGames(d,profile.id,picked.filter(p=>p.status!=='same'),{sport,kidId,minutes}));if(saved){setStatus([adding&&adding+' game'+(adding===1?'':'s')+' added',moving&&moving+' moved'].filter(Boolean).join(', ')+'. They’re on '+whose+' calendar'+(kid?' and in Rides':'')+'. When a new schedule comes out, paste it here again: KONO adds new games and moves changed ones.');setText('');setChoice({})}else setError('Not saved yet. Check the save status, then try again.')}catch(e){setError(e instanceof Error?e.message:'Could not add the games.')}finally{setBusy(false)}
 }
 const seasonGames=data.calendarEvents.filter(e=>e.profileId===profile.id&&e.kind==='sports'&&e.date>=addDays(today,-200)&&(e.kidId??'')===(kidId??'')&&homeAwayOf(e.title)).sort((a,b)=>a.date.localeCompare(b.date))
 const record=seasonGames.reduce((tally,g)=>{if(!g.result)return tally;const outcome=matchOutcome(g.result);return {...tally,[outcome]:tally[outcome]+1}},{win:0,loss:0,tie:0})
 const played=record.win+record.loss+record.tie
 const setResult=(id:string,result:MatchResult|undefined)=>void save(d=>({...d,calendarEvents:d.calendarEvents.map(e=>e.id===id?{...e,result}:e)}))
 const day=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})
 return <div className="wb-panel school-setup games-setup"><h3>Games</h3><p>Paste the schedule from the coach’s email or the league website, or upload a photo or PDF of it. KONO picks out {whose} games.</p>
 <fieldset disabled={busy}><DropZone accept="application/pdf,.pdf,image/jpeg,image/png,image/webp" icon="⚽" inputLabel="Choose a photo or PDF (up to 20 MB)" label="Upload the schedule" hint={ready?'A photo or PDF, any layout: KONO’s AI reads it':'A photo or PDF · drag, paste or tap'} onFiles={([f])=>{if(f)void read(f)}}/></fieldset>
 {reading&&<button type="button" onClick={()=>active.current?.abort()}>Cancel reading</button>}
 <label>Or paste it here<textarea rows={6} maxLength={100000} value={text} onChange={e=>{setText(e.target.value);setChoice({});setStatus('')}} placeholder={'Sat 4/11 9:00 AM Field 3 Tigers v Hawks\nvs. Hanover, Tue 10/14 4pm\n@ Wildcats 10/16 6:30'}/></label>
 {found.teams.length>2&&<div className="games-team" role="group" aria-label={'Which team is '+(kid?kid.name+'’s':'yours')+'?'}><p><b>{found.needsTeam?'This schedule has '+found.teams.length+' teams. Which one is '+(kid?kid.name+'’s':'yours')+'?':'Team'}</b></p><div className="games-chips">{found.teams.map(t=><button type="button" key={t} aria-pressed={team.toLowerCase()===t.toLowerCase()} onClick={()=>{setTeam(t);setChoice({})}}>{t}</button>)}</div></div>}
 {text.trim()&&!found.needsTeam&&!plans.length&&!reading&&<p className="wb-muted">KONO couldn’t find games in this. Each game needs a date, and a time or an opponent, like “Sat 4/11 9am vs Hawks”.</p>}
 {plans.length>0&&<>
  <h4>{plans.length} game{plans.length===1?'':'s'}{team?' for the '+team:''}</h4>
  <ul className="games-list">{plans.map(p=>{const g=p.game,id='game-'+key(g).replace(/\W/g,'')
   return <li key={key(g)} className={'is-'+p.status+(on(p)?'':' is-off')}><input id={id} type="checkbox" checked={on(p)} disabled={p.status==='same'} onChange={e=>setChoice({...choice,[key(g)]:e.target.checked})}/>
    <label htmlFor={id}><span className="games-when"><b>{day(g.date)}</b>{g.time?' · '+classTime(g.time):''}</span>
     <span className="games-what">{g.home===false?'@ ':'vs '}{g.opponent}{g.home!==undefined&&<span className={'home-away-badge is-'+(g.home?'home':'away')}>{g.home?'HOME':'AWAY'}</span>}</span>
     {g.place&&<small>📍 {g.place}</small>}
     {p.status==='moved'&&<small className="games-moved">Changed{p.was&&g.time&&p.was!==g.time?': was '+classTime(p.was):p.existing?.location!==g.place?': new place':''}</small>}
     {p.status==='same'&&<small>Already on the calendar</small>}
     {p.status==='new'&&g.date<today&&<small>Already played</small>}
    </label></li>})}</ul>
  <div className="import-fields"><label>Each game lasts<select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>{[45,60,75,90,120,150].map(m=><option key={m} value={m}>{m<60?m+' min':m%60?Math.floor(m/60)+' h '+m%60+' min':m/60+' hour'+(m>60?'s':'')}</option>)}</select></label><label>Dates are written<select value={order} onChange={e=>{setOrder(e.target.value as typeof order);setChoice({})}}><option value="mdy">Month / day (4/11)</option><option value="dmy">Day / month (11/4)</option></select></label></div>
  <button type="button" className="primary" disabled={busy||!(adding+moving)} onClick={()=>void commit()}>{busy?'Saving…':adding+moving?[adding&&'Add '+adding+' game'+(adding===1?'':'s'),moving&&(adding?'move ':'Move ')+moving].filter(Boolean).join(' and ')+(kid?' for '+kid.name:''):'Nothing new to add'}</button>
 </>}
 {status&&<p role="status">{status}</p>}{error&&<p role="alert">{error}</p>}
 {seasonGames.length>0&&<details className="season-record"><summary><b>Season record</b> <span className="season-record-tally">{record.win}-{record.loss}{record.tie?'-'+record.tie:''} · {played} of {seasonGames.length} played</span></summary>
  <ul className="season-record-list">{seasonGames.map(g=>{const outcome=g.result?matchOutcome(g.result):null;const badge=homeAwayOf(g.title)
   return <li key={g.id} className={outcome?'is-'+outcome:''}>
    <div className="season-record-row-head"><strong>{g.title.replace(/\s*(HOME|AWAY)$/,'')}</strong>{badge&&<span className={'home-away-badge is-'+badge.toLowerCase()}>{badge}</span>}<small>{day(g.date)}</small></div>
    <div className="season-record-score"><label>Us<input type="number" min={0} max={999} value={g.result?.ourScore??''} onChange={e=>setResult(g.id,{ourScore:Number(e.target.value),opponentScore:g.result?.opponentScore??0})}/></label><label>Opp<input type="number" min={0} max={999} value={g.result?.opponentScore??''} onChange={e=>setResult(g.id,{ourScore:g.result?.ourScore??0,opponentScore:Number(e.target.value)})}/></label>{outcome&&<span className={'match-outcome-chip is-'+outcome}>{outcome==='win'?'W':outcome==='loss'?'L':'T'}</span>}{g.result&&<button type="button" onClick={()=>setResult(g.id,undefined)}>Clear</button>}</div>
   </li>})}</ul>
 </details>}
 </div>
}
