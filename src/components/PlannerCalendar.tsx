import Icon from './Icon'
import {Fragment,lazy,Suspense,useEffect,useRef,useState,type CSSProperties,type DragEvent,type PointerEvent as ReactPointerEvent,type ReactNode,type TouchEvent} from 'react'
import {holdDrag} from './touchDrag'
import {PLAN_TYPE,hoverWeek,weekSlotAt} from './weekSlot'
import {toneVars} from '../store/tones'
import {smoothly} from '../store/viewTransition'
import {dayNames,localDate,peopleOf,type CalendarEvent,type AppData,type FamilyTodo,type SettingsData,type Task,eventOnDate} from '../store/model'
import {titleOf,type Collection,type Entry} from '../store/workspace'
import {addDays} from '../store/studyScheduler'
import {classKid,classOccurrences,classTime,type ClassOccurrence} from '../store/classSchedule'
import {PLANNER_SOURCES,classSource,entrySource,sourcesInPlan,type PlannerSource} from '../store/plannerSources'
import {holidayOn,schoolDayLabels} from '../store/schoolCalendar'
import {specialOn} from '../store/specialDays'
import {progressToday,stickersOn} from '../store/kidPlanner'
import {withoutDuplicates} from '../store/familyHub'
import {daysOffOn,dayOffIcon,dayOffLabel,eventOff} from '../store/daysOff'
import {findClashes} from '../store/clashes'
import {weekdayDates} from '../store/eventRepeat'
import {carriedOver} from '../store/overnight'
import {repeatLabel,todosOn} from '../store/familyTodos'
import {rememberEvent,sameWeekdayBefore} from '../store/eventMemory'
import TodoEditor,{type TodoOps} from './TodoEditor'
import {useLocalSetting} from '../hooks/useLocalSetting'
import {usePhoneWidth} from '../hooks/useComfort'
import {lazyPanel} from '../lazyPanel'
import {own,dateLabel,entryDate,isImportantEntry,type Page} from '../workspaceShared'
import Modal from './Modal'
import Avatar from './Avatar'
import KonoIcon from './KonoIcon'
import './month-grid.css'
import './planner-polish.css'
import './planner-v2.css'
import AssignmentProgress from './AssignmentProgress'
import type {WeekItem} from './WeekGrid'
import type * as Screens from '../WorkspaceSettings'
import type {KidItem} from './KidsPlanner'
import KonoEmpty from './KonoEmpty'
import type {PlannerRepository} from '../store/repository'

const WeekGrid=lazyPanel(()=>import('./WeekGrid'))
const KidsPlanner=lazy(()=>import('./KidsPlanner'))
const QuickFamilyAdd=lazyPanel<Parameters<typeof Screens.QuickFamilyAdd>[0]>(()=>import('../WorkspaceSettings').then(m=>({default:m.QuickFamilyAdd})))

/** Planner's calendar (month, week and day views), split from Workspace so it loads with the Planner page. */
export default function PlannerCalendar({remove,todoOps,onWall,menu,openSpecial,openDayOff,data,tasks,date,selectDate,create,render,renderClass,reschedule,planAt,stretchTo,edit,save,parentMode,quickAddEvent,personShown,peopleFilter}:{save?:PlannerRepository['update'];openDayOff?:(date:string)=>void;data:AppData;tasks:Task[];date:string;selectDate:(date:string)=>void;create:(key:Collection,date?:string,subjectId?:string,seed?:Partial<Entry>)=>void;render:(key:Collection,entry:Entry,compact?:boolean,inDay?:boolean)=>ReactNode;renderClass:(item:ClassOccurrence)=>ReactNode;reschedule:(key:Collection,entry:Entry,date:string)=>void;planAt:(key:Collection,entry:Entry,day:string,time:string)=>void;stretchTo:(key:Collection,entry:Entry,end:string)=>void;edit:(key:Collection,entry:Entry)=>void;remove?:(key:Collection,entry:Entry)=>void;setting:<K extends keyof SettingsData>(key:K,value:SettingsData[K])=>Promise<boolean>;navigate:(page:Page)=>void;parentMode:boolean;quickAddEvent:(date:string,payload:Screens.QuickFamilyPayload)=>Promise<boolean>;personShown:(x?:unknown)=>boolean;peopleFilter:ReactNode;onWall?:()=>void;menu?:ReactNode;openSpecial?:()=>void;todoOps?:TodoOps}){
 // Agenda (the list of what's coming, day by day) by default on a phone, where a week of hours is cramped;
 // Week on a wider screen. The Kids view is remembered on this device (a kid's tablet opens straight to it).
 // The view last chosen is remembered on this device.
 const [mode,setModeRaw]=useState(()=>{try{if(localStorage.getItem('kono-planner-kids')==='1'&&data.kids.some(k=>k.profileId===data.activeProfileId))return 'kids';const last=localStorage.getItem('kono-planner-view');return last==='agenda'||last==='week'||last==='month'?last:matchMedia('(max-width:600px)').matches?'agenda':'week'}catch{return 'week'}}),[month,setMonth]=useState(()=>localDate().slice(0,7))
 const setMode=(m:string)=>{setModeRaw(m);try{localStorage.setItem('kono-planner-kids',m==='kids'?'1':'0');if(m!=='kids')localStorage.setItem('kono-planner-view',m)}catch{/* per device only */}}
 const [dropTarget,setDropTarget]=useState(''),[dragging,setDragging]=useState<{key:Collection|'todo';id:string}|null>(null)
 // The class tapped on the week (by date and ID, so its card shows the latest after a change).
 const [classOpen,setClassOpen]=useState<{day:string;id:string}|null>(null)
 // The family to-do tapped on the week or month (by its day, since a repeating one shows on many).
 const [todoOpen,setTodoOpen]=useState<{day:string;id:string;editing?:boolean}|null>(null)
 // Parent mode's whole point is speed: click a date, pick who/what/when, done -- without opening the
 // full assignment/exam/note/event editor. Only ever offered when parentMode is on (see the toolbar
 // and Agenda-day buttons below); the state itself just tracks which date's popup is open, if any.
 const [quickAdd,setQuickAdd]=useState<{date:string;time?:string;end?:string}|null>(null),phone=usePhoneWidth()
 // Source chips (School · Canvas · Google · Sports · Mine): which sources are hidden, per device.
 const [hiddenRaw,setHiddenRaw]=useLocalSetting('kono-planner-hidden-sources:'+data.activeProfileId,'')
 const hiddenSources=new Set(hiddenRaw.split(',').filter(Boolean)),shown=(s:PlannerSource)=>!hiddenSources.has(s)
 const toggleSource=(s:PlannerSource)=>{const next=new Set(hiddenSources);if(next.has(s))next.delete(s);else next.add(s);setHiddenRaw([...next].join(','))}
 const available=sourcesInPlan(data)
 const kids=data.kids.filter(k=>k.profileId===data.activeProfileId)
 // The how-to line under the week shows the first few times, then gets out of the way.
 // The week's how-to sits behind a ? beside the dates (open by itself the very first time only), so the calendar
 // starts near the top.
 const [hintOpen,setHintOpen]=useState(()=>{try{const n=Number(localStorage.getItem('kono-week-hint')??0);localStorage.setItem('kono-week-hint',String(n+1));return n<1}catch{return false}})
 // Whose things show (Me and each kid) is Workspace's filter, shared with Home.
 const kidVisible=personShown
 // Me or a kid switched off in the people filter (inside Filters) counts as "some hidden" too.
 const peopleHidden=parentMode&&kids.length>0&&(!personShown(undefined)||kids.some(k=>!personShown(k.id)))
 const kidOf=(kidId?:string)=>kidId?kids.find(k=>k.id===kidId):undefined
 const scheduleClasses=(day:string)=>classOccurrences(data,day).filter(c=>shown(classSource(c))&&kidVisible(c.block.kidId?c.block:c.season))
 const entries=[
  ...tasks.filter(t=>kidVisible(t)).map(t=>({key:'tasks' as Collection,entry:t as unknown as Entry,date:t.due})),
  ...own(data,'exams').filter(e=>kidVisible(e)).map(e=>({key:'exams' as Collection,entry:e,date:String(e.due)})),
  ...own(data,'notes').filter(n=>entryDate(n)).map(n=>({key:'notes' as Collection,entry:n,date:entryDate(n)})),
  // The same event from two linked calendars shows once (store/familyHub).
  ...(withoutDuplicates(own(data,'calendarEvents') as unknown as CalendarEvent[]) as unknown as Entry[]).filter(e=>kidVisible(e)).map(e=>({key:'calendarEvents' as Collection,entry:e,date:String(e.date)})),
 ].filter(e=>shown(entrySource(e.key,e.entry)))
 const selectedEntries=entries.filter(entry=>entry.date===date)
 // A family plan's to-dos with a day (and each turn of a repeating one), for whoever is shown.
 // The To-dos chip (with the other Show chips) hides them from the calendar, per device.
 const todosHidden=hiddenRaw.split(',').includes('todos'),toggleTodos=()=>setHiddenRaw([...hiddenRaw.split(',').filter(x=>x&&x!=='todos'),...(todosHidden?[]:['todos'])].join(','))
 const hasTodos=!!todoOps&&(data.familyTodos??[]).some(t=>t.profileId===data.activeProfileId&&!t.done&&t.due)
 const dayTodos=(day:string):FamilyTodo[]=>todoOps&&!todosHidden?todosOn(data,data.activeProfileId,day).filter(t=>kidVisible(t.forKidId?{kidId:t.forKidId}:undefined)):[]
 const selectedClasses=scheduleClasses(date)
 const start=new Date(month+'-01T12:00:00'),gridStart=addDays(month+'-01',-start.getDay())
 const shift=(by:number)=>{const next=new Date(start);next.setMonth(next.getMonth()+by);setMonth(localDate(next).slice(0,7))}
 const dragEntry=(e:DragEvent<HTMLElement>,item:{key:Collection;entry:Entry})=>{window.setTimeout(()=>setDragging({key:item.key,id:item.entry.id}));e.dataTransfer.setData('application/json',JSON.stringify({key:item.key,id:item.entry.id}));e.dataTransfer.effectAllowed='move'}
 // A to-do dropped on another day goes there (a repeating one then repeats from that day).
 const moveTodo=(id:string,day:string)=>{const t=(data.familyTodos??[]).find(x=>x.id===id);if(t&&t.due!==day)todoOps?.move(id,day)}
 // Something dropped on a day (by mouse, by finger, or on the day dock) moves there.
 const dropItem=(dropped:{key:Collection|'todo';id:string},day:string)=>{if(dropped.key==='todo'){moveTodo(dropped.id,day);return}const item=entries.find(x=>x.entry.id===dropped.id&&x.key===dropped.key);if(item&&item.date!==day)reschedule(item.key,item.entry,day)}
 const dropOn=(day:string)=>({'data-drop-day':day,onDragOver:(e:DragEvent<HTMLElement>)=>{e.preventDefault();e.dataTransfer.dropEffect='move'},onDragEnter:()=>setDropTarget(day),onDragLeave:()=>setDropTarget(t=>t===day?'':t),onDrop:(e:DragEvent<HTMLElement>)=>{e.preventDefault();setDropTarget('');setDragging(null);const raw=e.dataTransfer.getData('application/json');if(!raw)return;try{dropItem(JSON.parse(raw) as {key:Collection|'todo';id:string},day)}catch{/* Ignore a drag payload from outside this calendar. */}}})
 // Hold and drag with a finger (touchDrag.ts); the mouse uses the browser's own drag and drop.
 const fingerDrag=(payload:{key:Collection|'todo';id:string})=>({onPointerDown:(e:ReactPointerEvent<HTMLElement>)=>holdDrag(e,{onStart:()=>setDragging(payload),onOver:d=>setDropTarget(d),onDrop:d=>dropItem(payload,d),onEnd:()=>{setDragging(null);setDropTarget('')}})})
 const dayHasPriority=(entry:{key:Collection;entry:Entry})=>isImportantEntry(entry.key,entry.entry)
 // An event whose people are all out sick or off that day says so on its card.
 // One that overlaps something else for the same person (or driver) says so, as the add box would have.
 const overlapsOf=(e:{key:Collection;entry:Entry})=>{if(e.key!=='calendarEvents')return [];const ev=e.entry as unknown as CalendarEvent;return ev.time&&!ev.done?findClashes(data,data.activeProfileId,{id:ev.id,dates:[ev.date],time:ev.time,endTime:ev.endTime,kidIds:peopleOf(ev),driver:ev.driver},dateLabel).map(c=>c.text):[]}
 const draggableEntry=(e:{key:Collection;entry:Entry})=>{const off=e.key==='calendarEvents'&&eventOff(data,data.activeProfileId,e.entry as unknown as {date:string;kidId?:string;kidIds?:string[]}),overlaps=off?[]:overlapsOf(e);return <div key={e.entry.id} className={'wb-draggable'+(off?' is-off':'')+(overlaps.length?' has-overlap':'')} draggable onDragStart={ev=>dragEntry(ev,e)} onDragEnd={()=>{setDragging(null);setDropTarget('')}} {...fingerDrag({key:e.key,id:e.entry.id})}>{off&&<span className="off-tag">Off today</span>}{overlaps.length>0&&<span className="overlap-tag" title={overlaps.join(' ')} aria-label={'Overlaps: '+overlaps.join(' ')}>⚠<span className="overlap-word"> Overlaps</span></span>}{render(e.key,e.entry,dayHasPriority(e),true)}</div>}
 // An exam/important item still floats to the top regardless of its time, but everything else sorts
 // chronologically -- so a day's events read top-to-bottom in time order, the same order their times
 // line up visually in the new family-event tile (see RecordCard's calendarEvents branch).
 const entryTime=(entry:{key:Collection;entry:Entry})=>entry.key==='calendarEvents'?entry.entry.time as string|undefined:entry.key==='tasks'?entry.entry.plannedTime as string|undefined:undefined
 const importantFirst=<T extends {key:Collection;entry:Entry}>(list:T[]):T[]=>[...list].sort((a,b)=>Number(dayHasPriority(b))-Number(dayHasPriority(a))||(entryTime(a)??'99:99').localeCompare(entryTime(b)??'99:99'))
 // The day as one timeline: things without a time first (the important ones leading), then everything with a
 // time in order, whatever it is: a class, a pickup or homework planned for 7. Finished work folds away at the end.
 // On today, a Now line sits between what's been and what's next.
 const agendaTimeline=(list:typeof entries,classes:ClassOccurrence[],now?:string)=>{
  const finished=list.filter(e=>e.key==='tasks'&&e.entry.done===true),open=list.filter(e=>!finished.includes(e)),timeOf=(e:typeof list[number])=>e.key==='exams'?undefined:entryTime(e)||undefined
  const untimed=importantFirst(open.filter(e=>!timeOf(e)))
  const timed=[...open.filter(timeOf).map(e=>({at:timeOf(e)!,node:draggableEntry(e)})),
   ...classes.map(c=>({at:c.displayStart??c.block.start??'99:99',node:renderClass(c)}))].sort((a,b)=>a.at.localeCompare(b.at))
  const at=now?timed.findIndex(t=>t.at>now):-1,line=now&&timed.length?<p key="now" className="agenda-now" aria-label={'Now, '+classTime(now)}><span>Now · {classTime(now)}</span></p>:null
  return <>{untimed.map(draggableEntry)}{line&&at===0?line:null}{timed.map((t,i)=><Fragment key={i}>{t.node}{line&&at===i+1?line:null}</Fragment>)}{line&&at===-1?line:null}{finished.length>0&&<details className="day-done"><summary>{finished.length} done</summary>{importantFirst(finished).map(draggableEntry)}</details>}</>
 }
 const attachedToClass=(entry:{key:Collection;entry:Entry;date:string},classes:ClassOccurrence[])=>Boolean(entry.entry.subjectId&&classes.some(c=>c.block.subjectId===entry.entry.subjectId&&c.date===entry.date))
 // The daily page: what isn't already listed under one of the day's classes.
 const dayLoose=selectedEntries.filter(e=>e.key==='exams'||!attachedToClass(e,selectedClasses)),todayDate=localDate()
 const nowClock=()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
 const dayEntries=Array.from({length:7},(_,i)=>({day:addDays(date,i),entries:entries.filter(e=>e.date===addDays(date,i)),classes:scheduleClasses(addDays(date,i))}))
 // A dot/list-item's color: whichever kid it's tagged to, so a parent scanning the grid sees "whose"
 // before "what subject" -- falling back to the subject color (and the priority red) exactly as
 // before for anything not tagged to a kid.
 // In a family plan your own things wear your profile color (Settings › Plans & account), like each kid's.
 const myColor=parentMode?data.profiles.find(p=>p.id===data.activeProfileId)?.color:undefined
 const dotColor=(entry:{key:Collection;entry:Entry})=>kidOf(entry.entry.kidId as string|undefined)?.color??(dayHasPriority(entry)?'#d24864':myColor??data.subjects.find(s=>s.id===entry.entry.subjectId)?.color??'#d9828a')
 const classDotColor=(c:ClassOccurrence)=>kidOf(classKid(c))?.color??data.subjects.find(s=>s.id===c.block.subjectId)?.color??'#b77c98'
 // Whose it is, as a letter on each week item (only when there are kids to tell apart).
 const meInitial=(data.profiles.find(p=>p.id===data.activeProfileId)?.name.trim()[0]??'').toUpperCase()
 const whoOf=(kidId?:string)=>kids.length?((kidOf(kidId)?.name.trim()[0]??meInitial).toUpperCase()||undefined):undefined
 const todoColor=(t:FamilyTodo)=>kidOf(t.forKidId)?.color??myColor??'#9a8fb0'
 // Week view: Sunday to Saturday around the selected date, classes and timed items at their hour.
 // On an iPhone seven columns are too narrow to read, so it shows three days from the selected one.
 // How many days the week view shows: 1, 3 or the whole week, remembered on this device (phones start at 3).
 const [spanSetting,setSpan]=useLocalSetting('kono-planner-days','')
 // On a phone Week is three days from the one you're on: seven columns there are too narrow to read a title.
 const span=spanSetting==='1'?1:['3','7'].includes(spanSetting)?Number(spanSetting):phone?3:7,whole=span===7
 const weekStart=whole?addDays(date,-new Date(date+'T12:00:00').getDay()):date,weekDays=Array.from({length:span},(_,i)=>addDays(weekStart,i)),weekStep=span
 const later=(t:string,by:number)=>{const m=Math.min(24*60-1,Number(t.slice(0,2))*60+Number(t.slice(3,5))+by);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
 const weekItems:WeekItem[]=mode!=='week'?[]:weekDays.flatMap(day=>[
  ...scheduleClasses(day).map(c=>({id:c.id,day,title:c.block.label,start:c.timePending?undefined:c.displayStart??c.block.start,end:c.displayEnd??c.block.end,color:classDotColor(c),who:whoOf(classKid(c))})),
  // Last night's late-night events, still going this morning: in the day's all-day row.
  ...carriedOver(entries.filter(e=>e.key==='calendarEvents').map(e=>({...e,date:e.date,time:e.entry.time as string|undefined,endTime:e.entry.endTime as string|undefined})),day).map(e=>({id:'cont:'+e.entry.id,day,title:'↪ '+(titleOf(e.entry)||'Untitled')+' (until '+classTime(e.endTime!)+')',color:dotColor(e)})),
  ...dayTodos(day).map(t=>({id:'todo:'+t.id,drag:'todo:'+t.id,day,title:'✔ '+t.title,color:todoColor(t),who:whoOf(t.forKidId)})),
  ...entries.filter(e=>eventOnDate({date:e.date,endDate:e.key==='calendarEvents'?(e.entry.endDate as string|undefined):undefined},day)).map(e=>{const span=e.key==='calendarEvents'&&!!e.entry.endDate,start=span?undefined:entryTime(e);return {id:e.key+':'+e.entry.id,drag:e.key==='notes'?undefined:e.key+':'+e.entry.id,stretch:!!start&&(e.key==='calendarEvents'||e.key==='tasks'),day,title:(e.key==='calendarEvents'&&eventOff(data,data.activeProfileId,e.entry as unknown as {date:string;kidId?:string;kidIds?:string[]})?'Off: ':overlapsOf(e).length?'⚠ ':'')+(titleOf(e.entry)||'Untitled'),start,end:e.key==='calendarEvents'?e.entry.endTime as string|undefined:start?later(start,Number(e.entry.estimatedMinutes)||60):undefined,color:dotColor(e),color2:kidOf((e.entry.kidIds as string[]|undefined)?.find(k=>k!==e.entry.kidId))?.color,who:whoOf(e.entry.kidId as string|undefined),important:dayHasPriority(e)}}),
 ])
 // To plan: homework with no time yet (due in the next three weeks, or a little late) and coming tests, as chips
 // to drag onto a time on the week. Dropping homework on its due day gives it that time; on an earlier day, a
 // study session for it (store/weekDrop). With a finger: hold a chip, then drag.
 const trayItems=[...tasks.filter(t=>!t.done&&!t.plannedTime&&t.due>=addDays(todayDate,-7)&&t.due<=addDays(todayDate,21)).map(t=>({key:'tasks' as Collection,entry:t as unknown as Entry,due:t.due,title:t.title||'Untitled',minutes:t.estimatedMinutes,color:data.subjects.find(x=>x.id===t.subjectId)?.color})),
  ...data.exams.filter(e=>e.profileId===data.activeProfileId&&!e.done&&e.due>todayDate&&e.due<=addDays(todayDate,21)).map(e=>({key:'exams' as Collection,entry:e as unknown as Entry,due:e.due,title:'Study for '+(e.title||'your test'),minutes:undefined as number|undefined,color:data.subjects.find(x=>x.id===e.subjectId)?.color}))]
  .sort((a,b)=>a.due.localeCompare(b.due)).slice(0,24)
 const planDrop=(payload:string,day:string,time:string)=>{const [key,id]=payload.split(':') as [Collection,string];const item=trayItems.find(i=>i.key===key&&i.entry.id===id);if(item)planAt(item.key,item.entry,day,time)}
 const [trayDragging,setTrayDragging]=useState(false)
 const dueText=(d:string)=>d<todayDate?'late':d===todayDate?'due today':d===addDays(todayDate,1)?'due tomorrow':'due '+new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})
 const planTray=trayItems.length>0?<section className={'plan-tray'+(trayDragging?' is-dragging':'')} aria-label="To plan">
  <header><b>To plan</b><small>{phone?'Hold one and drag it onto a time':'Drag one onto a time to plan when you’ll do it'}</small></header>
  <ul>{trayItems.map(i=><li key={i.key+i.entry.id}><button type="button" className={'plan-chip'+(i.due<todayDate?' is-late':'')+(i.key==='exams'?' is-test':'')} style={{'--chip':i.color??'#7a5cc0'} as CSSProperties} draggable aria-label={i.title+', '+dueText(i.due)+'. Drag onto a time to plan it'}
   onDragStart={e=>{e.dataTransfer.setData(PLAN_TYPE,i.key+':'+i.entry.id);e.dataTransfer.effectAllowed='copy';window.setTimeout(()=>setTrayDragging(true))}} onDragEnd={()=>{setTrayDragging(false);hoverWeek(null)}}
   onPointerDown={e=>holdDrag(e,{hit:(x,y)=>{const slot=weekSlotAt(x,y);hoverWeek(slot);return slot?slot.day+'|'+slot.time:''},onStart:()=>setTrayDragging(true),onOver:()=>undefined,onDrop:k=>{const [day,time]=k.split('|');if(day&&time)planDrop(i.key+':'+i.entry.id,day,time)},onEnd:()=>{setTrayDragging(false);hoverWeek(null)}})}
   onClick={()=>edit(i.key,i.entry)}>
   <i aria-hidden="true"><Icon name={i.key==='exams'?'tests':'pin'} size={18}/></i><span><b>{i.title}</b><small>{dueText(i.due)}{i.minutes?' · '+i.minutes+' min':''}</small></span><em aria-hidden="true">⋮⋮</em>
  </button></li>)}</ul>
 </section>:null
 const dropOnWeek=(drag:string,day:string,time?:string)=>{
  if(drag.startsWith('todo:')){moveTodo(drag.slice(5),day);return}
  const item=entries.find(e=>e.key+':'+e.entry.id===drag)
  if(!item)return
  if(time)planAt(item.key,item.entry,day,time);else if(item.date!==day)reschedule(item.key,item.entry,day)
 }
 const stretchOnWeek=(drag:string,end:string)=>{const item=entries.find(e=>e.key+':'+e.entry.id===drag);if(item)stretchTo(item.key,item.entry,end)}
 // Tapping something on the week opens it right there: an assignment, exam or event in its editor, a
 // class as its card (notes, skip, add for this class), so there's no scrolling down to the daily page.
 const openOnWeek=(item:WeekItem)=>{
  if(item.id.startsWith('todo:')){setTodoOpen({day:item.day,id:item.id.slice(5)});return}
  const entry=entries.find(e=>e.key+':'+e.entry.id===item.id)
  if(entry){edit(entry.key,entry.entry);return}
  const occurrence=scheduleClasses(item.day).find(c=>c.id===item.id)
  if(occurrence)setClassOpen({day:item.day,id:occurrence.id});else selectDate(item.day)
 }
 const openClass=classOpen?scheduleClasses(classOpen.day).find(c=>c.id===classOpen.id):undefined
 // On a phone, 1 or 3 days: a quick sideways swipe goes to the next or previous days (a hold still drags).
 const swipeStart=useRef<{x:number;y:number;t:number}|null>(null)
 const swipe={
  onTouchStart:(e:TouchEvent)=>{const t=e.touches[0];swipeStart.current=e.touches.length===1&&t&&!(e.target as Element).closest?.('.week-item.is-movable')?{x:t.clientX,y:t.clientY,t:Date.now()}:null},
  onTouchEnd:(e:TouchEvent)=>{const s=swipeStart.current,t=e.changedTouches[0];swipeStart.current=null;if(!s||!t||Date.now()-s.t>600)return;const dx=t.clientX-s.x,dy=t.clientY-s.y;if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy))selectDate(addDays(date,dx<0?weekStep:-weekStep))},
 }
 // Quick add's repeat runs to the end of the school year (or ten weeks), and suggests drivers already used.
 const schoolYearEnd=(from:string)=>data.studySeasons.filter(x=>x.active&&x.school&&x.profileId===data.activeProfileId&&x.school.lastClassDate>from).map(x=>x.school!.lastClassDate).sort().at(-1)??addDays(from,70)
 const me=data.profiles.find(p=>p.id===data.activeProfileId)?.name
 const drivers=[...new Set([...(me&&me!=='Learner'?[me]:[]),...data.calendarEvents.map(e=>e.driver).filter((d):d is string=>!!d)])].slice(0,12)
 const addAt=(day:string,time:string,end?:string)=>{selectDate(day);if(parentMode)setQuickAdd({date:day,time,end});else create('calendarEvents',day,undefined,{time,endTime:end??later(time,60)})}
 // The week's hold menu › Delete: a to-do, or an assignment, exam or event (to Trash, with Undo).
 const deleteOnWeek=(item:WeekItem)=>{
  if(item.id.startsWith('todo:')){todoOps?.remove(item.id.slice(5));return}
  const entry=entries.find(e=>e.key+':'+e.entry.id===item.id)
  if(entry)remove?.(entry.key,entry.entry)
 }
 // One switcher, like a family wall calendar: Agenda (the list of what's coming, day by day); Day and Week, the
 // hour grid; and Month.
 const views:[string,string,()=>void,boolean][]=[['Agenda','schedule',()=>setMode('agenda'),mode==='agenda'],['Day','day',()=>{setMode('week');setSpan('1')},mode==='week'&&span===1],...(phone?[['3 days','week',()=>{setMode('week');setSpan('3')},mode==='week'&&span===3] as [string,string,()=>void,boolean]]:[]),['Week','week',()=>{setMode('week');setSpan('7')},mode==='week'&&span===7],['Month','month',()=>setMode('month'),mode==='month'],...(kids.length&&save?[['Kids','kids',()=>setMode('kids'),mode==='kids'] as [string,string,()=>void,boolean]]:[])]
 // Keys on a computer (not while typing, not under a dialog): ← → earlier and later, T today, 1–4 the views
 // (Agenda, Day, Week, Month), N something new on the day you're on.
 const keyRef=useRef<(e:KeyboardEvent)=>void>(()=>undefined)
 keyRef.current=e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open],.family-hub,.focus-mode'))return
  const t=e.target as HTMLElement|null;if(t&&(t.closest('input,textarea,select,[contenteditable=true]')))return
  const k=e.key.toLowerCase()
  if(k==='arrowleft'||k==='arrowright'){const by=k==='arrowleft'?-1:1;if(mode==='month')shift(by);else if(mode==='week')selectDate(addDays(date,by*weekStep));else if(mode==='agenda')selectDate(addDays(date,by*7));else return;e.preventDefault()}
  else if(k==='t'){selectDate(todayDate);setMonth(todayDate.slice(0,7))}
  else if(['1','2','3','4'].includes(k)){views[Number(k)-1]?.[2]()}
  else if(k==='n'){create('tasks',date);e.preventDefault()}
 }
 useEffect(()=>{const on=(e:KeyboardEvent)=>keyRef.current(e);window.addEventListener('keydown',on);return()=>window.removeEventListener('keydown',on)},[])
 // Month: each day's things as small pills in that person's color (a class's pill is lighter), the
 // timed ones in time order; a pill opens the item, and one you can move drags to another day.
 const shortTime=(t?:string)=>{if(!t)return '';const h=Number(t.slice(0,2)),m=t.slice(3,5);return (h%12||12)+(m==='00'?'':':'+m)+(h<12?'a':'p')}
 const personOf=(kidId?:string)=>{const k=kidOf(kidId);return k?{name:k.name,emoji:k.emoji,photo:k.photo,color:k.color}:undefined}
 // Birthdays, countdowns and school holidays: all-day, first in the day.
 const specials=(day:string)=>specialOn(data,data.activeProfileId,day)
 const specialColor=(kidId?:string)=>kidOf(kidId)?.color??myColor??'#d9828a'
 const offOn=(day:string)=>daysOffOn(data,data.activeProfileId,day)
 const dayBanners=(day:string)=>{const holiday=holidayOn(data,day),list=specials(day),off=offOn(day);return holiday||list.length||off.length?<div className="special-day-banners">{off.map(d=><p key={d.id} className="special-day-banner is-day-off"><span aria-hidden="true">{dayOffIcon(d.reason)} </span>{dayOffLabel(data,d)}{openDayOff&&<button type="button" className="link-button" onClick={()=>openDayOff(day)}>Change</button>}</p>)}{holiday&&<p className="special-day-banner is-holiday"><span aria-hidden="true">🏖️ </span>No school: {holiday}</p>}{list.map(x=><p key={x.day.id} className="special-day-banner" style={{'--pill':specialColor(x.day.kidId)} as CSSProperties}><span aria-hidden="true">{x.icon} </span>{x.label}</p>)}</div>:null}
 const monthPills=(day:string)=>[
  ...offOn(day).map(d=>({key:'o'+d.id,time:'00:00',important:true,node:<button type="button" key={'o'+d.id} className="month-pill is-day-off" style={{'--pill':'#9aa5b1'} as CSSProperties} aria-label={dayOffLabel(data,d)+' · '+dateLabel(day)} onClick={()=>openDayOff?.(day)}>{phone?<span className="month-pill-icon" aria-hidden="true">{dayOffIcon(d.reason)}</span>:<span className="month-pill-text">{dayOffIcon(d.reason)} {dayOffLabel(data,d)}</span>}</button>})),
  ...(holidayOn(data,day)?[{key:'holiday',time:'00:00',important:true,node:<span key="holiday" className="month-pill is-holiday" style={{'--pill':'#8fb3d9'} as CSSProperties}>{phone?<span className="month-pill-icon" aria-hidden="true">🏖️</span>:<span className="month-pill-text">🏖️ {holidayOn(data,day)}</span>}</span>}]:[]),
  ...specials(day).map(x=>({key:'s'+x.day.id,time:'00:01',important:true,node:<button type="button" key={'s'+x.day.id} className="month-pill is-special" style={{'--pill':specialColor(x.day.kidId)} as CSSProperties} aria-label={x.label+' · '+dateLabel(day)} onClick={()=>openSpecial?.()}>{phone?<span className="month-pill-icon" aria-hidden="true">{x.icon}</span>:<span className="month-pill-text">{x.icon} {x.label}</span>}</button>})),
  ...dayTodos(day).map(t=>({key:'t'+t.id,time:'99:98',important:false,node:<button type="button" key={'t'+t.id} className="month-pill is-todo" style={{'--pill':todoColor(t),...toneVars(todoColor(t))} as CSSProperties} draggable={!phone} onDragStart={ev=>{ev.stopPropagation();window.setTimeout(()=>setDragging({key:'todo',id:t.id}));ev.dataTransfer.setData('application/json',JSON.stringify({key:'todo',id:t.id}));ev.dataTransfer.effectAllowed='move'}} onDragEnd={()=>{setDragging(null);setDropTarget('')}} {...fingerDrag({key:'todo',id:t.id})} aria-label={'To-do: '+t.title+' · '+dateLabel(day)} onClick={()=>setTodoOpen({day,id:t.id})}>{phone?<span className="month-pill-icon" aria-hidden="true">✔</span>:<span className="month-pill-text">✔ {t.title}</span>}</button>})),
  ...scheduleClasses(day).map(c=>({key:'c'+c.id,time:c.timePending?undefined:c.displayStart??c.block.start,important:false,node:<button type="button" key={'c'+c.id} className="month-pill is-class" style={{'--pill':classDotColor(c)} as CSSProperties} aria-label={c.block.label+' (class) · '+dateLabel(day)} onClick={()=>setClassOpen({day,id:c.id})}>{!phone&&<span className="month-pill-text">{c.block.label}</span>}</button>})),
  ...entries.filter(e=>eventOnDate({date:e.date,endDate:e.key==='calendarEvents'?(e.entry.endDate as string|undefined):undefined},day)).map(e=>{const time=e.key==='calendarEvents'&&e.entry.endDate?undefined:entryTime(e),who=personOf(e.entry.kidId as string|undefined),title=titleOf(e.entry)||'Untitled',important=dayHasPriority(e);const off=e.key==='calendarEvents'&&eventOff(data,data.activeProfileId,e.entry as unknown as {date:string;kidId?:string;kidIds?:string[]});return {key:e.key+e.entry.id,time,important,node:<button type="button" key={e.key+e.entry.id} className={'month-pill'+(important?' is-priority':'')+(e.entry.done||off?' is-done':'')} style={{'--pill':dotColor(e),'--pill-2':kidOf((e.entry.kidIds as string[]|undefined)?.find(k=>k!==e.entry.kidId))?.color??dotColor(e),...toneVars(dotColor(e))} as CSSProperties} draggable={e.key!=='notes'} onDragStart={ev=>{ev.stopPropagation();dragEntry(ev,e)}} onDragEnd={()=>{setDragging(null);setDropTarget('')}} {...(e.key!=='notes'?fingerDrag({key:e.key,id:e.entry.id}):{})} aria-label={(important?'Important: ':'')+title+(time?' · '+shortTime(time):'')+(who?' · '+who.name:'')+' · '+dateLabel(day)} onClick={()=>edit(e.key,e.entry)}>{!phone&&<>{who&&<Avatar className="month-pill-face" who={who}/>}{time&&<time>{shortTime(time)}</time>}<span className="month-pill-text">{important?'★ ':''}{title}</span></>}</button>}}),
 ].sort((a,b)=>Number(b.important)-Number(a.important)||(a.time??'99:99').localeCompare(b.time??'99:99'))
 // A day's to-dos as a checklist (the daily page and Schedule): ticking a repeating one moves it on.
 const todoList=(day:string)=>{const list=dayTodos(day);return list.length?<div className="planner-todos"><strong>To-do</strong><ul aria-label={'To-dos for '+dateLabel(day)}>{list.map(t=><li key={t.id} style={{'--kid-color':todoColor(t)} as CSSProperties}><label><input type="checkbox" checked={false} onChange={()=>todoOps?.tick(t.id,day)}/><span>{t.title}</span>{t.repeat&&<small>🔁 {repeatLabel(t.repeat).toLowerCase()}</small>}{kidOf(t.forKidId)&&<small>{kidOf(t.forKidId)!.name}</small>}</label></li>)}</ul></div>:null}
 const openTodo=todoOpen?(data.familyTodos??[]).find(t=>t.id===todoOpen.id):undefined
 // Tapping a day (or "+3 more") shows that day's page under the month.
 const dayPaper=useRef<HTMLDivElement>(null)
 const openDay=(day:string)=>{selectDate(day);requestAnimationFrame(()=>dayPaper.current?.scrollIntoView({behavior:'smooth',block:'nearest'}))}
 const heroDate=new Date(date+'T12:00:00')
 // The week strip (Agenda and Day): the selected day's week, a dot per thing on each day in its person's color;
 // tap a day to go to it, ‹ › for the week before or after.
 const stripStart=addDays(date,-heroDate.getDay()),stripDays=Array.from({length:7},(_,i)=>addDays(stripStart,i))
 const stripDots=(day:string)=>[...scheduleClasses(day).map(classDotColor),...entries.filter(e=>e.date===day).map(dotColor),...dayTodos(day).map(todoColor)]
 const weekStrip=(mode==='agenda'||(mode==='week'&&span===1))?<div className="planner-strip" role="group" aria-label="Pick a day"><button type="button" className="planner-strip-step" aria-label="Week before" onClick={()=>{const d=addDays(date,-7);selectDate(d);setMonth(d.slice(0,7))}}>‹</button>{stripDays.map(day=>{const dots=stripDots(day),d=new Date(day+'T12:00:00');return <button type="button" key={day} className={'planner-strip-day'+(day===date?' is-selected':'')+(day===todayDate?' is-today':'')+(dots.length?'':' is-free')} aria-pressed={day===date} aria-label={dateLabel(day)+(dots.length?' · '+dots.length+' thing'+(dots.length===1?'':'s'):' · free')} onClick={()=>{selectDate(day);setMonth(day.slice(0,7))}}><small>{d.toLocaleDateString(undefined,{weekday:'narrow'})}</small><b>{d.getDate()}</b><i aria-hidden="true">{dots.slice(0,3).map((c,k)=><u key={k} style={{background:c}}/>)}</i></button>})}<button type="button" className="planner-strip-step" aria-label="Week after" onClick={()=>{const d=addDays(date,7);selectDate(d);setMonth(d.slice(0,7))}}>›</button></div>:null
 const anyProgress=kids.length>0&&['',...kids.map(k=>k.id)].some(id=>progressToday(data,data.activeProfileId,localDate(),id).total>0)
 return <section className="wb-panel cozy-calendar-shell"><div className="calendar-hero planner-head"><div className="planner-head-row"><div className="planner-head-title"><h2>{heroDate.toLocaleDateString(undefined,{month:'long'})} <span>{heroDate.getFullYear()}</span></h2><small>{date===todayDate?'Today · ':''}{heroDate.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</small></div><div className="calendar-hero-tools">{date!==todayDate&&<button type="button" className="calendar-today" title="Go back to today on the calendar and daily page" onClick={()=>{selectDate(todayDate);setMonth(todayDate.slice(0,7))}}>↩ Back to today</button>}{onWall&&<button type="button" className="calendar-wall" title="KONO laid out for a tablet on the wall or the counter" onClick={onWall}><span aria-hidden="true">📺</span> Wall &amp; tablet mode</button>}</div>{menu}</div><div className="calendar-views" role="group" aria-label="Calendar view">{views.map(([label,id,pick,on])=><button type="button" key={id} className={'calendar-view-'+id} aria-pressed={on} onClick={()=>smoothly(pick)}>{label}</button>)}</div>{weekStrip}</div>
  {/* What to show (sources, to-dos, whose things): one Filters control, open on a wide screen. */}
  {(available.length>1||hasTodos||!!peopleFilter)&&<details className="planner-filters"><summary>Filters{hiddenSources.size||todosHidden||peopleHidden?' · some hidden':''}</summary>
  {(available.length>1||hasTodos)&&<div className="planner-source-chips" role="group" aria-label="Show on calendar"><span className="planner-chips-label" aria-hidden="true">Show</span>{available.length>1&&PLANNER_SOURCES.filter(s=>available.includes(s.id)).map(s=><button type="button" key={s.id} title={s.title} aria-pressed={shown(s.id)} className={'source-chip source-'+s.id} onClick={()=>toggleSource(s.id)}>{s.label}</button>)}{hasTodos&&<button type="button" title="The family to-dos with a day" aria-pressed={!todosHidden} className="source-chip source-todos" onClick={toggleTodos}>✔ To-dos</button>}</div>}

  {peopleFilter}
  </details>}
  {(mode==='week'||mode==='month')&&anyProgress&&<ul className="people-progress" aria-label="Today, person by person">{[{id:'',name:data.profiles.find(p=>p.id===data.activeProfileId)?.name??'Me',color:myColor??'#8c7265'},...kids.filter(k=>kidVisible({kidId:k.id})).map(k=>({id:k.id,name:k.name,color:k.color}))].map(p=>{const {done,total}=progressToday(data,data.activeProfileId,localDate(),p.id)
   return <li key={p.id||'me'} style={{'--kid-color':p.color} as CSSProperties} aria-label={p.name+': '+done+' of '+total+' done today'}><i aria-hidden="true">{p.name.trim()[0]?.toUpperCase()}</i><span><b>{p.name}</b><small>{done}/{total}</small><em aria-hidden="true"><u style={{width:(total?done/total*100:0)+'%'}}/></em></span></li>})}</ul>}
  {mode==='week'&&<><div className="wb-section-head week-grid-nav"><button aria-label={whole?'Previous week':span===1?'Previous day':'Previous days'} onClick={()=>selectDate(addDays(date,-weekStep))}>‹</button><h3>{span===1?new Date(weekDays[0]+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}):<>{new Date(weekDays[0]+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})} – {new Date(weekDays[weekDays.length-1]+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})}</>}</h3><button type="button" className="week-grid-help" aria-label="How the calendar works" aria-expanded={hintOpen} onClick={()=>setHintOpen(v=>!v)}><KonoIcon name="help"/></button><button aria-label={whole?'Next week':span===1?'Next day':'Next days'} onClick={()=>selectDate(addDays(date,weekStep))}>›</button></div>{hintOpen&&<p className="wb-muted week-grid-hint">{phone?(span<7?'Swipe for more days. ':'')+'Tap to open or add. Hold something for Edit, Move or Delete (or hold and drag it); hold an empty time and drag to draw how long. Drag the bottom edge to make it longer.':'Tap anything to open it, or an empty time to add something then. Drag across empty time to draw how long. Drag something to move it, or hold or right-click it for Edit, Move or Delete; drag its bottom edge to make it longer. Keys: ← → to move, T for today, 1–4 for the views, N to add.'}</p>}{planTray}<div className={'week-grid-scroll'+(phone&&span>3?' is-fit':'')} {...(phone?swipe:{})}><WeekGrid days={weekDays} items={weekItems} selected={date} onSelect={selectDate} onAddAt={addAt} onOpen={openOnWeek} onDrop={dropOnWeek} onStretch={stretchOnWeek} onDelete={remove||todoOps?deleteOnWeek:undefined} dayLabel={dateLabel} onExternalDrop={planDrop}/></div></>}
  {openTodo&&todoOpen&&<Modal title={todoOpen.editing?'Change to-do':openTodo.title} close={()=>setTodoOpen(null)}>{todoOpen.editing?<TodoEditor todo={openTodo} kids={kids} onCancel={()=>setTodoOpen({...todoOpen,editing:false})} onDelete={()=>{todoOps?.remove(openTodo.id);setTodoOpen(null)}} onSave={changes=>{todoOps?.update(openTodo.id,changes);setTodoOpen(null)}}/>:<div className="planner-todo-sheet"><p>{dateLabel(todoOpen.day)}{openTodo.repeat?' · 🔁 '+repeatLabel(openTodo.repeat).toLowerCase():''}{kidOf(openTodo.forKidId)?' · For '+kidOf(openTodo.forKidId)!.name:''}</p><p className="wb-muted">A family to-do. {openTodo.repeat?'Done moves it to its next turn.':'Done crosses it off.'} Drag it to another day to move it.</p><div className="wb-toolbar"><button type="button" className="primary" onClick={()=>{todoOps?.tick(openTodo.id,todoOpen.day);setTodoOpen(null)}}>✔ Done</button>{openTodo.repeat&&todoOps?.skip&&<button type="button" onClick={()=>{todoOps.skip!(openTodo.id,todoOpen.day);setTodoOpen(null)}}>⏭ Skip this one</button>}<button type="button" onClick={()=>setTodoOpen({...todoOpen,editing:true})}>Edit</button><button type="button" onClick={()=>setTodoOpen(null)}>Close</button></div></div>}</Modal>}
  {openClass&&<Modal title={dateLabel(openClass.date)} close={()=>setClassOpen(null)}><div className="week-class-sheet">{renderClass(openClass)}</div></Modal>}
  {mode==='kids'&&save&&<Suspense fallback={<div className="kids-planner is-loading" aria-hidden="true"/>}><KidsPlanner data={data} date={date} today={localDate()} selectDate={selectDate} kids={kids.filter(k=>kidVisible({kidId:k.id}))} familyName="Family" me={{color:myColor}} save={save} items={[
   ...selectedEntries.filter(e=>e.key!=='notes').map(({key,entry}):KidItem=>{const ev=entry as unknown as CalendarEvent&{plannedTime?:string;due?:string};return {id:String(entry.id),title:titleOf(entry),time:key==='calendarEvents'?ev.time:ev.plannedTime,end:key==='calendarEvents'?ev.endTime:undefined,kind:key==='calendarEvents'?ev.kind:key==='exams'?'exam':'assignment',people:peopleOf(ev),done:key==='calendarEvents'?false:Boolean(entry.done),...(ev.location?{location:ev.location}:{}),open:()=>edit(key,entry)}}),
   ...selectedClasses.map((c):KidItem=>({id:c.id,title:c.block.label,time:c.displayStart??c.block.start,end:c.displayEnd??c.block.end,kind:'lesson',people:c.block.kidId?[c.block.kidId]:peopleOf(c.season),...(c.block.location?{location:c.block.location}:{}),open:()=>setClassOpen({day:date,id:c.id})})),
  ]}/></Suspense>}
  {mode==='month'&&<><div className="wb-section-head"><button aria-label="Previous month" onClick={()=>shift(-1)}>‹</button><h3>{start.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h3><button aria-label="Next month" onClick={()=>shift(1)}>›</button></div><div className={'month-grid'+(phone?' is-phone':'')}>{dayNames.map(d=><span className="month-grid-head" key={d}>{d.slice(0,phone?1:3)}</span>)}{Array.from({length:42},(_,i)=>addDays(gridStart,i)).map(day=>{const dayEntriesForDate=entries.filter(e=>e.date===day),classes=scheduleClasses(day),important=dayEntriesForDate.filter(dayHasPriority),pills=monthPills(day),fit=phone?7:4,shownPills=pills.length>fit?pills.slice(0,fit-1):pills,more=pills.length-shownPills.length;return <div key={day} className={'month-cell'+(day.slice(0,7)!==month?' is-other-month':'')+(day===todayDate?' is-today':'')+(day<todayDate?' is-past':'')+(date===day?' is-selected':'')+(important.length?' has-priority':'')+(dropTarget===day?' drop-target':'')} style={{'--busy':Math.min(1,(dayEntriesForDate.length+dayTodos(day).length)/4)} as CSSProperties} {...dropOn(day)}><button type="button" className="month-day" aria-label={dateLabel(day)+' · '+(dayEntriesForDate.length+classes.length)+' entries · '+important.length+' important · '+schoolDayLabels(data,day).join(' · ')} aria-pressed={date===day} onClick={()=>openDay(day)}><span className="month-day-num">{Number(day.slice(-2))}</span>{(()=>{const st=stickersOn(data,data.activeProfileId,day).filter(x=>kidVisible(x.kidId?{kidId:x.kidId}:undefined));return st.length?<span className="month-stickers" aria-label={'Stickers: '+st.map(x=>x.emoji).join(' ')}>{st.slice(0,3).map(x=>x.emoji).join('')}</span>:null})()}{!phone&&<span className="school-day-mini">{schoolDayLabels(data,day).map(label=>label.slice(label.indexOf(':')+1).trim()).join(' · ')}</span>}</button>{shownPills.length>0&&<div className="month-pills">{shownPills.map(p=>p.node)}{more>0&&<button type="button" className="month-more" aria-label={more+' more on '+dateLabel(day)} onClick={()=>openDay(day)}>+{more}{phone?'':' more'}</button>}</div>}</div>})}</div></>}
  {mode==='agenda'&&<div className="wb-agenda-upcoming"><h4>{date===todayDate?'The next 7 days':new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})+' – '+new Date(addDays(date,6)+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</h4>{dayEntries.map(({day,entries:dayEntriesForDate,classes:dayClasses},i)=>{if(i>=2&&!parentMode&&!dayClasses.length&&!dayEntriesForDate.length)return null
   // A free day after today is a small chip (still a drop target, ＋ adds to it); free days in a row share one strip.
   const free=(d:typeof dayEntries[number])=>!d.classes.length&&!d.entries.length&&!dayTodos(d.day).length
   if(i>0&&free(dayEntries[i])){
    if(free(dayEntries[i-1])&&i-1>0)return null
    const run:string[]=[];for(let k=i;k<dayEntries.length&&free(dayEntries[k])&&(parentMode||k<2);k++)run.push(dayEntries[k].day)
    return <div key={day} className="wb-agenda-free-strip"><span className="wb-agenda-free-label">{run.length>1?'Free':i===1?'Tomorrow is free':'Free'}</span><div className="wb-agenda-free-days">{run.map(d=><div key={d} className={'wb-agenda-day is-empty is-chip'+(dropTarget===d?' drop-target':'')} {...dropOn(d)}><button type="button" className="wb-agenda-chip" aria-label={'Add for '+dateLabel(d)} title={'Add for '+dateLabel(d)} onClick={()=>parentMode?setQuickAdd({date:d}):create('calendarEvents',d)}><small>{new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})}</small><b>{Number(d.slice(-2))}</b><i aria-hidden="true">＋</i><span className="sr-only">{new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'long'})}</span></button></div>)}</div></div>
   }
   const important=dayEntriesForDate.filter(dayHasPriority).length,count=dayClasses.length+dayEntriesForDate.length+dayTodos(day).length;return <div key={day} className={'wb-agenda-day-wrap has-add'+(day===todayDate?' is-today':'')+(count?'':' is-free')}><details open className={'wb-agenda-day'+(count?'':' is-empty')+(dropTarget===day?' drop-target':'')} {...dropOn(day)}><summary><span className="agenda-leaf" aria-hidden="true"><small>{new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})}</small><b>{Number(day.slice(-2))}</b></span><h3>{i===0?'Today':i===1?'Tomorrow':new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'long'})}<small className="wb-agenda-day-date"><span className="wb-agenda-sep" aria-hidden="true"> · </span>{dateLabel(day)}</small></h3><span className="wb-agenda-day-meta">{important>0&&<small className="wb-agenda-important">{important} important</small>}{count>0?<small className="wb-agenda-count">{count} item{count===1?'':'s'}</small>:<small className="wb-agenda-free">Free</small>}</span></summary>{dayBanners(day)}{schoolDayLabels(data,day).map(label=><p className="school-day-label" key={label}>{label}</p>)}{agendaTimeline(dayEntriesForDate.filter(e=>e.key==='exams'||!attachedToClass(e,dayClasses)),dayClasses,day===todayDate?nowClock():undefined)}{todoList(day)}{!dayClasses.length&&!dayEntriesForDate.length&&!dayTodos(day).length&&<KonoEmpty compact pose="tea" title="Nothing scheduled"/>}</details><button type="button" className="quick-add-kid-event wb-agenda-add" aria-label={'Add for '+dateLabel(day)} title={'Add for '+dateLabel(day)} onClick={()=>parentMode?setQuickAdd({date:day}):create('calendarEvents',day)}>＋</button></div>})}{!parentMode&&dayEntries.slice(2).every(d=>!d.classes.length&&!d.entries.length)&&<p className="wb-muted wb-agenda-empty-note">Nothing else scheduled this week.</p>}<div className="agenda-more">{date!==todayDate&&<button type="button" onClick={()=>selectDate(todayDate)}>Back to today</button>}<button type="button" className="agenda-next" onClick={()=>{selectDate(addDays(date,7));window.scrollTo({top:0,behavior:'smooth'})}}>Next 7 days ›</button></div></div>}
  {/* Only shown in Month view: in Agenda mode the selected date is always day 0 of "This week"
      above (dayEntries starts counting from `date`), so this would just repeat that day's own
      list. Month view has no other per-day detail panel, so a clicked date still needs one here. */}
  {mode!=='agenda'&&<div className={'planner-day-paper'+(mode==='week'&&span===1?' is-day-span':'')} ref={dayPaper}><header><small>YOUR DAILY PAGE</small><div className="planner-day-nav"><button type="button" aria-label="Previous day" onClick={()=>{const d=addDays(date,-1);selectDate(d);setMonth(d.slice(0,7))}}>‹</button><h3>{date===todayDate?'Today · ':''}{dateLabel(date)}</h3><button type="button" aria-label="Next day" onClick={()=>{const d=addDays(date,1);selectDate(d);setMonth(d.slice(0,7))}}>›</button></div></header>
  {/* The same layout as the Sanctuary's "Today's schedule": progress, the school-day note, the day's
      classes as compact cards (with what's due for each), then everything else under "Also". */}
  {dayBanners(date)}{openDayOff&&kids.length>0&&!offOn(date).length&&<button type="button" className="link-button day-off-open" onClick={()=>openDayOff(date)}>🤒 Someone out sick, or a snow day?</button>}<AssignmentProgress tasks={tasks} date={date} label={dateLabel(date)}/>{schoolDayLabels(data,date).map(label=><p className="school-day-label" key={label}>{label}</p>)}
  <section className={'planner-day-board'+(dropTarget===date?' drop-target':'')} aria-label={'Plan for '+dateLabel(date)} {...dropOn(date)}>{selectedClasses.length>0&&<div className="today-schedule-list">{selectedClasses.map(renderClass)}</div>}{dayLoose.length>0&&<div className="tomorrow-extra-list"><strong>{selectedClasses.length?(date===todayDate?'Also today':'Also on this day'):(date===todayDate?'Today':'On this day')}</strong>{importantFirst(dayLoose).map(draggableEntry)}</div>}{todoList(date)}{!selectedClasses.length&&!dayLoose.length&&!dayTodos(date).length&&<KonoEmpty pose={date===todayDate?'tea':'sleep'} title={date===todayDate?'A free day':'Nothing planned yet'}>Nothing on {date===todayDate?'today':dateLabel(date)}. Add something, or drag it here from another day.</KonoEmpty>}</section>
  <div className="planner-date-tools"><details className="planner-add-menu"><summary>＋ Add to this date</summary><div>{parentMode&&<button type="button" className="quick-add-kid-event" onClick={e=>{(e.currentTarget.closest('details') as HTMLDetailsElement|null)?.removeAttribute('open');setQuickAdd({date})}}>👪 For a kid (with repeats and driver)</button>}<button onClick={()=>create('tasks',date)}>Assignment</button><button onClick={()=>create('notes',date)}>Study note</button><button className="is-priority" onClick={()=>create('exams',date)}>★ Exam / project</button><button onClick={()=>create('calendarEvents',date,undefined,{kind:'lesson'})}>Lesson</button><button onClick={()=>create('calendarEvents',date,undefined,{kind:'work'})}>Work</button><button onClick={()=>create('calendarEvents',date)}>Reminder / event</button></div></details></div>
  </div>}
  {quickAdd&&<Modal title={'Add for '+dateLabel(quickAdd.date)} close={()=>setQuickAdd(null)}>{<QuickFamilyAdd recall={t=>rememberEvent(data,data.activeProfileId,t)} repeats={sameWeekdayBefore(data,data.activeProfileId,quickAdd.date)} kids={kids} time={quickAdd.time} endAt={quickAdd.end} date={quickAdd.date} until={schoolYearEnd(quickAdd.date)} drivers={drivers} clashes={p=>findClashes(data,data.activeProfileId,{dates:[quickAdd.date,...weekdayDates(quickAdd.date,p.repeatDays,p.until)],time:p.time,endTime:p.endTime,kidIds:p.kidIds,driver:p.driver},dateLabel)} onCancel={()=>setQuickAdd(null)} onSave={async payload=>{if(await quickAddEvent(quickAdd.date,payload))setQuickAdd(null)}}/>}</Modal>}
  {/* While something is being dragged: the next seven days along the bottom, to drop it on (handy on a phone,
     where the day it's going to can be screens away). */}
  {dragging&&<div className="drop-dock" role="group" aria-label="Drop on a day">{Array.from({length:7},(_,i)=>addDays(date<todayDate?todayDate:date,i)).map(day=><div key={day} className={'drop-dock-day'+(dropTarget===day?' drop-target':'')+(day===todayDate?' is-today':'')} {...dropOn(day)}><small>{day===todayDate?'Today':new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})}</small><b>{Number(day.slice(-2))}</b></div>)}</div>}
  </section>
}
