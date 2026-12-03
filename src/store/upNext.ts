import type {Exam,Task} from './model'
import {addDays} from './studyScheduler'

/** What Up next shows when nothing is late: the next unfinished assignment due within a week, else the next
 * test within a week to study for, else nothing. */
export function upNext(tasks:Task[],exams:Exam[],today:string):{task?:Task;exam?:Exam}|null{
 const soon=addDays(today,7)
 const task=tasks.filter(t=>!t.done&&t.due>=today&&t.due<=soon).sort((a,b)=>a.due.localeCompare(b.due)||(a.plannedTime??'').localeCompare(b.plannedTime??''))[0]
 if(task)return {task}
 const exam=exams.filter(e=>!e.done&&e.due>=today&&e.due<=soon).sort((a,b)=>a.due.localeCompare(b.due))[0]
 return exam?{exam}:null
}

/** Today's "Then": the next few things after Up next, within a week: unfinished assignments and tests, soonest
 * first, leaving out the one Up next already shows (and anything late, which the Overdue card has). */
export function thenList(tasks:Task[],exams:Exam[],today:string,skip:string|undefined,limit=3):({task:Task;exam?:undefined}|{exam:Exam;task?:undefined})[]{
 const soon=addDays(today,7)
 const items=[
  ...tasks.filter(t=>!t.done&&t.id!==skip&&t.due>=today&&t.due<=soon).map(task=>({task,due:task.due,at:task.plannedTime??''})),
  ...exams.filter(e=>!e.done&&e.id!==skip&&e.due>=today&&e.due<=soon).map(exam=>({exam,due:exam.due,at:''})),
 ].sort((a,b)=>a.due.localeCompare(b.due)||a.at.localeCompare(b.at))
 return items.slice(0,limit).map(i=>'task' in i?{task:i.task}:{exam:i.exam})
}

/** Free time before the next timed thing today (an event, a class, a practice): how many minutes there are and
 * what's next. Only a window of 10 minutes to 4 hours counts; anything else isn't worth planning around. */
export type FreeWindow={minutes:number;until:{title:string;time:string}}
const mins=(clock:string)=>{const [h,m]=clock.split(':').map(Number);return h*60+m}
export function freeWindow(events:{title:string;time?:string}[],nowClock:string):FreeWindow|null{
 const now=mins(nowClock)
 const next=events.filter(e=>e.time&&/^\d{2}:\d{2}$/.test(e.time)&&mins(e.time)>now).sort((a,b)=>a.time!.localeCompare(b.time!))[0]
 if(!next)return null
 const minutes=mins(next.time!)-now
 return minutes>=10&&minutes<=240?{minutes,until:{title:next.title,time:next.time!}}:null
}
/** How long a task takes (its estimate, or 25 minutes). */
export const taskMinutes=(t:Task)=>t.estimatedMinutes&&t.estimatedMinutes>0?t.estimatedMinutes:25
/** Up next, time-aware: when the top task won't fit in the free time before the next thing, the soonest-due
 * task (within two days) that does fit goes first instead. Otherwise Up next is unchanged. */
export function fitFirst(tasks:Task[],today:string,top:Task|undefined,window:FreeWindow|null):Task|undefined{
 if(!top||!window||taskMinutes(top)<=window.minutes)return top
 const soon=addDays(today,2)
 return tasks.filter(t=>!t.done&&t.id!==top.id&&t.due>=today&&t.due<=soon&&taskMinutes(t)<=window.minutes).sort((a,b)=>a.due.localeCompare(b.due)||taskMinutes(a)-taskMinutes(b))[0]??top
}
