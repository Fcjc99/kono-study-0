import {lazy,Suspense,useMemo,useState,useSyncExternalStore} from 'react'
import type {AppData,CalendarEvent} from '../store/model'
import type {PlannerRepository} from '../store/repository'
import {teamsOf} from '../store/teams'
import {linkedSnapshot,onLinkedChange,parseLinked} from '../store/linkedCalendars'
import {classTime} from '../store/classSchedule'
import {addDays} from '../store/studyScheduler'
import './kid-teams.css'

const CoachMessage=lazy(()=>import('./CoachMessage'))
const ICON:Record<string,string>={Soccer:'⚽',Basketball:'🏀',Baseball:'⚾',Softball:'🥎',Football:'🏈',Hockey:'🏒',Lacrosse:'🥍',Tennis:'🎾',Volleyball:'🏐',Swim:'🏊',Swimming:'🏊',Track:'🏃',Gymnastics:'🤸',Cheer:'📣',Wrestling:'🤼',Karate:'🥋',Dance:'💃',Golf:'⛳'}

/** Teams on the Family page (rules in store/teams): for each kid, each sport with the next game and the
 * next practice, the season record, the team app calendars kept in sync, and two ways to keep it right:
 * Update schedule (paste the coach's latest, store/gameSchedule) and a coach's message (store/scheduleChanges). */
export default function KidTeams({data,profileId,today,save,onUpdate,onOpen}:{data:AppData;profileId:string;today:string;save:PlannerRepository['update'];onUpdate:(kidId:string,sport:string)=>void;onOpen:(event:CalendarEvent)=>void}){
 const kids=data.kids.filter(k=>k.profileId===profileId)
 const linkedRaw=useSyncExternalStore(onLinkedChange,()=>linkedSnapshot(profileId),()=>'[]'),linked=useMemo(()=>parseLinked(linkedRaw),[linkedRaw])
 const [coachFor,setCoachFor]=useState<string|null>(null)
 const label=(e:CalendarEvent)=>(e.date===today?'Today':e.date===addDays(today,1)?'Tomorrow':new Date(e.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))+(e.time?' · '+classTime(e.time):'')
 if(!kids.length)return null
 return <section className="kid-teams-list" aria-label="Teams">{kids.map(kid=>{
  const teams=teamsOf(data,profileId,kid.id,today),links=linked.filter(c=>c.kidId===kid.id)
  return <section key={kid.id} className="wb-panel kid-teams" data-kid={kid.id} aria-label={kid.name+'’s teams'}>
   <header><h2>{kid.name}’s teams</h2><button type="button" className="kid-teams-add" onClick={()=>onUpdate(kid.id,'')}>＋ Add a team</button></header>
   {!teams.length&&!links.length&&<p className="wb-muted">No teams yet. Add a sport’s practices and its game schedule, or follow the team app’s calendar (TeamSnap, GameChanger and others), and {kid.name}’s games and practices show here.</p>}
   {teams.length>0&&<ul className="kid-team-cards">{teams.map(t=>{const played=t.record.win+t.record.loss+t.record.tie
    return <li key={t.sport} className="kid-team">
     <div className="kid-team-head"><span className="kid-team-icon" aria-hidden="true">{ICON[t.sport]??'🏅'}</span><h3>{t.sport==='Team'?'Practices & games':t.sport}</h3>{played>0&&<span className="kid-team-record" title="Wins, losses and ties">{t.record.win}-{t.record.loss}{t.record.tie?'-'+t.record.tie:''}</span>}</div>
     <dl>
      {t.nextGame&&<><dt>Next game</dt><dd><button type="button" className="link-button" onClick={()=>onOpen(t.nextGame!)}>{label(t.nextGame)} · {t.nextGame.title.replace(new RegExp('^'+t.sport+'\\s+','i'),'')}</button>{t.nextGame.location&&<small> 📍 {t.nextGame.location}</small>}</dd></>}
      {t.nextPractice&&<><dt>Next practice</dt><dd><button type="button" className="link-button" onClick={()=>onOpen(t.nextPractice!)}>{label(t.nextPractice)}</button>{t.nextPractice.location&&<small> 📍 {t.nextPractice.location}</small>}</dd></>}
      {t.gamesLeft>0&&<><dt>Games left</dt><dd>{t.gamesLeft}</dd></>}
     </dl>
     <button type="button" className="kid-team-update" onClick={()=>onUpdate(kid.id,t.sport==='Team'?'':t.sport)}>Update schedule</button>
    </li>})}</ul>}
   {links.length>0&&<ul className="kid-team-links" aria-label="Team app calendars">{links.map(c=><li key={c.url}>🔄 <b>{c.name||'Team calendar'}</b> <small>{c.lastSynced?'checked '+new Date(c.lastSynced).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'}):'not checked yet'}{c.lastResult?' · '+c.lastResult:''}</small></li>)}</ul>}
   <button type="button" className="kid-teams-coach" aria-expanded={coachFor===kid.id} onClick={()=>setCoachFor(coachFor===kid.id?null:kid.id)}>📨 The coach sent a change</button>
   {coachFor===kid.id&&<Suspense fallback={null}><CoachMessage data={data} profileId={profileId} today={today} kidId={kid.id} kidName={kid.name} save={save}/></Suspense>}
  </section>})}</section>
}
