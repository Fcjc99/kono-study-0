import {eventOnDate,type AppData,type CalendarEvent,type Exam,type Task} from './model'
import {addDays} from './studyScheduler'
import {todosOn} from './familyTodos'
import type {CareEvent} from './konoCare'
import type {FamilyTodo} from './model'

/** The weekly reset with KONO (components/WeeklyReset): one guided pass over the week, a step at a time:
 * how last week went, what's left over, the week ahead, who's doing what (a family plan), then done.
 * On Saturday and Sunday it looks at next week (Monday to Sunday); on other days, at the next seven days
 * from today. Finishing it once a week earns a small thank-you in coins from KONO, saved like the prize
 * wheel ('reset-<first day>' in KONO's care log, so two devices agree). */

export const RESET_COINS=15
export function resetRange(today:string){
 const day=new Date(today+'T12:00:00').getDay(),weekend=day===0||day===6
 const from=weekend?addDays(today,day===6?2:1):today
 return {from,to:addDays(from,6),weekend,label:weekend?'Next week':'The next seven days'}
}
export const resetEventId=(from:string)=>'reset-'+from
export const resetDone=(log:CareEvent[],from:string)=>log.some(e=>e.id===resetEventId(from))
export const resetEvent=(from:string,now:Date):CareEvent=>({id:resetEventId(from),kind:'coin',at:now.toISOString(),item:'reset',n:RESET_COINS})

/** What's still open from before the week starts (oldest first). */
export const leftovers=(tasks:Task[],from:string)=>tasks.filter(t=>!t.done&&t.due<from).sort((a,b)=>a.due.localeCompare(b.due))

export type ResetDay={date:string;events:CalendarEvent[];due:Task[];tests:Exam[];todos:FamilyTodo[]}
export function resetDays(data:AppData,profileId:string,tasks:Task[],exams:Exam[],from:string):ResetDay[]{
 return Array.from({length:7},(_,i)=>{const date=addDays(from,i);return {date,
  events:data.calendarEvents.filter(e=>e.profileId===profileId&&!e.planFor&&eventOnDate(e,date)).sort((a,b)=>(a.time??'').localeCompare(b.time??'')),
  due:tasks.filter(t=>!t.done&&t.due===date),tests:exams.filter(e=>!e.done&&e.due===date),todos:todosOn(data,profileId,date)}})
}
/** The busiest day (events, then tests count double), or null for a quiet week. */
export function busiestDay(days:ResetDay[]){const load=(d:ResetDay)=>d.events.length+d.due.length+d.tests.length*2+d.todos.length;const top=[...days].sort((a,b)=>load(b)-load(a))[0];return top&&load(top)>0?top:null}

export type Person={id:string;name:string;color:string;events:number;todos:number}
/** Who's doing what this week: each kid's events and to-dos, and what's not anyone's yet. */
export function whoDoesWhat(data:AppData,profileId:string,days:ResetDay[],me:string){
 const kids=data.kids.filter(k=>k.profileId===profileId)
 const people:Person[]=[{id:'',name:me,color:'var(--wb-accent)',events:0,todos:0},...kids.map(k=>({id:k.id,name:k.name,color:k.color??'var(--wb-accent)',events:0,todos:0}))]
 const unassigned=new Map<string,FamilyTodo>()
 for(const d of days){
  for(const e of d.events){const ids=[e.kidId,...(e.kidIds??[])].filter(Boolean) as string[];if(!ids.length)people[0].events++;for(const id of new Set(ids)){const p=people.find(x=>x.id===id);if(p)p.events++}}
  for(const t of d.todos){if(!t.forKidId){people[0].todos++;unassigned.set(t.id,t)}else{const p=people.find(x=>x.id===t.forKidId);if(p)p.todos++}}
 }
 return {people,unassigned:[...unassigned.values()]}
}

/** KONO's line for the week ahead. */
export function weekLine(days:ResetDay[]){
 const tests=days.reduce((n,d)=>n+d.tests.length,0),busy=busiestDay(days),total=days.reduce((n,d)=>n+d.events.length+d.due.length+d.tests.length+d.todos.length,0)
 if(!total)return 'A wide-open week! KONO says: a good one to get ahead, or to rest.'
 const name=busy?new Date(busy.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long'}):''
 return (tests?tests+(tests===1?' test':' tests')+' this week. ':'')+(busy?name+' looks busiest, so maybe get a head start the day before.':'')
}
