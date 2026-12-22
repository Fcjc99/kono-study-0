import './week-tiles.css'
import {toneVars} from '../store/tones'
import {PLAN_TYPE,PLAN_HOVER} from './weekSlot'
import {useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent,type DragEvent as ReactDragEvent} from 'react'
import {classTime} from '../store/classSchedule'
import {vibrate} from '../game/haptics'

/** One thing on the week: timed ones sit at their hour, the rest in the "All day" row. */
/** `drag` ("tasks:ID", "exams:ID", "calendarEvents:ID") lets it be moved onto an hour or a day;
 * `stretch` lets a timed one be made longer or shorter by its bottom edge. */
/** who: whose it is, as a letter in their color on the item (Skylight-style); none for no one in particular. */
export type WeekItem={id:string;day:string;title:string;start?:string;end?:string;color:string;color2?:string;who?:string;important?:boolean;drag?:string;stretch?:boolean}

const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3,5))
const clock=(m:number)=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
const HOUR=56,SNAP=15,LONG_PRESS_MS=300,MOUSE_HOLD_MS=500
const snap=(m:number)=>Math.round(m/SNAP)*SNAP

/** Where a drag would land: an hour on a day (with the stretch's new end), or a day's All day row. */
type Landing={day:string;from?:number;to?:number}
type Drag={item:WeekItem;mode:'move'|'stretch';pointer:number;x:number;y:number;grab:number;length:number;active:boolean;landing:Landing|null;timer?:number;held?:boolean;moved?:boolean}
/** Drawing a new time on an empty stretch of a day: press (and on a touch screen hold), then drag. */
type Draw={day:string;pointer:number;x:number;y:number;anchor:number;from:number;to:number;active:boolean;timer?:number}

/** Planner › Week: seven days side by side with an hour grid. Tapping an empty hour adds something
 * then; holding on an empty time and dragging draws how long it runs (onAddAt with an end). Tapping
 * an item opens it to edit (onOpen). An item can be dragged onto another time or day (onDrop, see
 * store/weekDrop) and a timed one stretched by its bottom edge (onStretch), in 15-minute steps. With a
 * mouse a drag starts as soon as it moves; on a touch screen press and hold first, so a swipe still
 * scrolls (the bottom-edge grip stretches straight away). Holding an item and letting go without
 * moving it (or a right-click) opens a small menu: Edit, Move (then tap the new time) and Delete. A short
 * one (under 40 minutes) reads on one line and has no bottom grip, so a finger holding it always moves it
 * (its length is in the menu). */
export default function WeekGrid({days,items,selected,onSelect,onAddAt,onOpen,onDrop,onStretch,onDelete,dayLabel,onExternalDrop}:{days:string[];items:WeekItem[];selected:string;onSelect:(day:string)=>void;onAddAt:(day:string,time:string,end?:string)=>void;onOpen?:(item:WeekItem)=>void;onDrop?:(drag:string,day:string,time?:string)=>void;onStretch?:(drag:string,end:string)=>void;onDelete?:(item:WeekItem)=>void;dayLabel:(day:string)=>string;onExternalDrop?:(payload:string,day:string,time:string)=>void}){
 const [drag,setDrag]=useState<Drag|null>(null)
 // Something from outside the grid (the To plan tray) being dragged over a time: where it would land.
 const [ext,setExt]=useState<{day:string;from:number;color?:string}|null>(null)
 const dragRef=useRef<Drag|null>(null),swallowClick=useRef(false)
 const columns=useRef(new Map<string,HTMLElement>()),allDayCells=useRef(new Map<string,HTMLElement>()),body=useRef<HTMLDivElement>(null)
 const update=(next:Drag|null)=>{dragRef.current=next;setDrag(next)}
 const [draw,setDraw]=useState<Draw|null>(null),drawRef=useRef<Draw|null>(null),swallowSlot=useRef(false)
 const updateDraw=(next:Draw|null)=>{drawRef.current=next;setDraw(next)}
 // The hold menu (where it opens) and an item picked up with its Move (waiting for a tap on a new time).
 const [menu,setMenu]=useState<{item:WeekItem;x:number;y:number}|null>(null),[moving,setMoving]=useState<WeekItem|null>(null)
 useEffect(()=>{
  if(!menu&&!moving)return
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMenu(null);setMoving(null)}}
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 },[menu,moving])
 useEffect(()=>{const on=(e:Event)=>{const d=(e as CustomEvent<{day:string;from:number}|null>).detail;setExt(d)};window.addEventListener(PLAN_HOVER,on);const end=()=>setExt(null);window.addEventListener('dragend',end);return()=>{window.removeEventListener(PLAN_HOVER,on);window.removeEventListener('dragend',end)}},[])
 const timed=items.filter(i=>i.start),allDay=items.filter(i=>!i.start)
 // A late-night event (ends before it starts) fills its evening to midnight; the next day shows the rest.
 const ends=timed.map(i=>i.end&&i.end!==i.start?(i.end>i.start!?minutes(i.end):24*60):minutes(i.start!)+60)
 const first=Math.min(7,...timed.map(i=>Math.floor(minutes(i.start!)/60))),last=Math.min(24,Math.max(21,...ends.map(m=>Math.ceil(m/60))))
 const hours=Array.from({length:last-first},(_,i)=>first+i)
 // Opening a week whose first timed thing is out of view scrolls to it, so a family whose day starts at
 // 3 PM sees it.
 const firstStart=timed.length?Math.min(...timed.map(i=>minutes(i.start!))):null
 useEffect(()=>{const el=body.current;if(!el||firstStart===null)return;const at=(firstStart/60-first)*HOUR;if(at>el.clientHeight-HOUR)el.scrollTop=Math.max(0,at-HOUR/2)
 // eslint-disable-next-line react-hooks/exhaustive-deps -- only when a different week opens
 },[days[0],days.length])
 // On a phone the week scrolls sideways: open it on the chosen day (today, at first), not on Sunday.
 useEffect(()=>{const col=columns.current.get(selected),sc=col?.closest('.week-grid-scroll.is-wide') as HTMLElement|null;if(!col||!sc)return
  const left=col.getBoundingClientRect().left-sc.getBoundingClientRect().left+sc.scrollLeft-56;if(left<sc.scrollLeft||left+col.offsetWidth>sc.scrollLeft+sc.clientWidth)sc.scrollLeft=Math.max(0,left)
 },[selected,days.length])
 // A clock tick each minute moves the red "now" line down today's column.
 const [,setTick]=useState(0)
 useEffect(()=>{const t=window.setInterval(()=>setTick(n=>n+1),60000);return()=>window.clearInterval(t)},[])
 const today=new Date(),todayIso=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0')
 const span=(i:WeekItem)=>({from:minutes(i.start!),to:i.end&&i.end!==i.start?(i.end>i.start!?minutes(i.end):24*60):minutes(i.start!)+60})

 // Once a drag has started on a touch screen, the page mustn't scroll under the finger.
 useEffect(()=>{
  const hold=(e:TouchEvent)=>{if(dragRef.current?.active||drawRef.current?.active)e.preventDefault()}
  document.addEventListener('touchmove',hold,{passive:false})
  return ()=>{document.removeEventListener('touchmove',hold);clearTimeout(dragRef.current?.timer);clearTimeout(drawRef.current?.timer)}
 },[])

 const landingAt=(d:Drag,x:number,y:number):Landing|null=>{
  const inside=(el:HTMLElement)=>{const r=el.getBoundingClientRect();return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom?r:null}
  if(d.mode==='stretch'){
   const col=columns.current.get(d.item.day),r=col?.getBoundingClientRect()
   if(!r)return null
   const from=minutes(d.item.start!),to=Math.max(from+SNAP,Math.min(last*60,snap(first*60+(y-r.top)/HOUR*60)))
   return {day:d.item.day,from,to}
  }
  for(const [day,cell] of allDayCells.current)if(inside(cell))return {day}
  for(const [day,col] of columns.current){
   const r=col.getBoundingClientRect()
   if(x<r.left||x>=r.right)continue
   const from=Math.max(first*60,Math.min(last*60-SNAP,snap(first*60+(y-r.top-d.grab)/HOUR*60)))
   return {day,from,to:Math.min(24*60,from+d.length)}
  }
  return null
 }
 const begin=(item:WeekItem,mode:Drag['mode'])=>(e:ReactPointerEvent<HTMLElement>)=>{
  if(e.button!==0||!item.drag)return
  if(mode==='stretch')e.stopPropagation()
  // The item follows the pointer from here on, even once it's off the item (a stretch leaves it at once).
  const el=e.currentTarget.closest<HTMLElement>('.week-item')!,box=el.getBoundingClientRect()
  try{el.setPointerCapture(e.pointerId)}catch{/* Not capturable (already released). */}
  const length=item.start?span(item).to-span(item).from:60
  const d:Drag={item,mode,pointer:e.pointerId,x:e.clientX,y:e.clientY,grab:item.start?Math.max(0,e.clientY-box.top):0,length,active:false,landing:null}
  // A mouse drag (and a stretch) starts as soon as it moves; a finger has to press and hold. A hold that
  // lets go without moving opens the menu instead.
  if(mode==='move')d.timer=window.setTimeout(()=>{const c=dragRef.current;if(!c||c.pointer!==d.pointer||c.active)return
   if(e.pointerType==='touch'){vibrate(15);update({...c,active:true,held:true,landing:landingAt(c,c.x,c.y)})}else update({...c,held:true})},e.pointerType==='touch'?LONG_PRESS_MS:MOUSE_HOLD_MS)
  update(d)
 }
 const move=(e:ReactPointerEvent<HTMLElement>)=>{
  const d=dragRef.current
  if(!d||d.pointer!==e.pointerId)return
  // A finger wobbles a little while it holds still; a mouse doesn't.
  const far=Math.hypot(e.clientX-d.x,e.clientY-d.y)>(e.pointerType==='touch'?12:6)
  if(!d.active){
   if(!far)return
   // A finger that moves before the hold is a scroll, not a drag.
   if(e.pointerType==='touch'&&d.mode==='move'){clearTimeout(d.timer);update(null);return}
  }
  if(!far&&!d.moved)return
  clearTimeout(d.timer)
  // Near the top or bottom of the hours, keep scrolling them.
  const b=body.current?.getBoundingClientRect()
  if(b&&body.current){if(e.clientY<b.top+28)body.current.scrollTop-=10;else if(e.clientY>b.bottom-28)body.current.scrollTop+=10}
  update({...d,x:e.clientX,y:e.clientY,active:true,moved:true,landing:landingAt(d,e.clientX,e.clientY)})
 }
 const end=(e:ReactPointerEvent<HTMLElement>)=>{
  const d=dragRef.current
  if(!d||d.pointer!==e.pointerId)return
  clearTimeout(d.timer);update(null)
  if(e.type==='pointercancel')return
  if(d.held&&!d.moved){swallowClick.current=true;setTimeout(()=>{swallowClick.current=false},0);setMenu({item:d.item,x:e.clientX,y:e.clientY});return}
  if(!d.active)return
  swallowClick.current=true;setTimeout(()=>{swallowClick.current=false},0)
  const at=d.landing
  if(!at||!d.item.drag)return
  if(d.mode==='stretch'){const to=clock(Math.min(24*60-1,at.to!));if(to!==d.item.end)onStretch?.(d.item.drag,to);return}
  const time=at.from===undefined?undefined:clock(at.from)
  if(at.day===d.item.day&&time===d.item.start)return
  onDrop?.(d.item.drag,at.day,time)
 }
 const open=(item:WeekItem)=>()=>{if(swallowClick.current){swallowClick.current=false;return}if(onOpen)onOpen(item);else onSelect(item.day)}
 const handlers=(item:WeekItem)=>item.drag&&(onDrop||onStretch)?{onPointerDown:begin(item,'move'),onPointerMove:move,onPointerUp:end,onPointerCancel:end,onContextMenu:(e:{preventDefault:()=>void;clientX:number;clientY:number})=>{e.preventDefault();if(!dragRef.current)setMenu({item,x:e.clientX,y:e.clientY})}}:{}
 // Drawing a new time: where the pointer is on a day, in 15-minute steps.
 const minuteAt=(day:string,y:number)=>{const r=columns.current.get(day)?.getBoundingClientRect();return r?Math.max(first*60,Math.min(last*60,first*60+(y-r.top)/HOUR*60)):first*60}
 const drawSpan=(d:Draw,y:number)=>{const at=snap(minuteAt(d.day,y));return at>=d.anchor+SNAP?{from:d.anchor,to:at}:at<d.anchor?{from:at,to:d.anchor+SNAP}:{from:d.anchor,to:d.anchor+SNAP}}
 const drawBegin=(day:string)=>(e:ReactPointerEvent<HTMLElement>)=>{
  if(e.button!==0||moving)return
  try{e.currentTarget.setPointerCapture(e.pointerId)}catch{/* Not capturable. */}
  const anchor=Math.min(last*60-SNAP,Math.floor(minuteAt(day,e.clientY)/SNAP)*SNAP)
  const d:Draw={day,pointer:e.pointerId,x:e.clientX,y:e.clientY,anchor,from:anchor,to:Math.min(24*60,anchor+60),active:false}
  // On a touch screen, hold first (a swipe still scrolls the hours); a mouse draws as soon as it drags.
  if(e.pointerType==='touch')d.timer=window.setTimeout(()=>{const c=drawRef.current;if(c&&c.pointer===d.pointer&&!c.active){vibrate(15);updateDraw({...c,active:true})}},LONG_PRESS_MS)
  updateDraw(d)
 }
 const drawMove=(e:ReactPointerEvent<HTMLElement>)=>{
  const d=drawRef.current
  if(!d||d.pointer!==e.pointerId)return
  // A finger wobbles a little while it holds still; a mouse doesn't.
  const far=Math.hypot(e.clientX-d.x,e.clientY-d.y)>(e.pointerType==='touch'?12:6)
  if(!d.active){
   if(!far)return
   if(e.pointerType==='touch'){clearTimeout(d.timer);updateDraw(null);return}
  }
  const b=body.current?.getBoundingClientRect()
  if(b&&body.current){if(e.clientY<b.top+28)body.current.scrollTop-=10;else if(e.clientY>b.bottom-28)body.current.scrollTop+=10}
  if(!d.active&&!far)return
  updateDraw({...d,active:true,...drawSpan(d,e.clientY)})
 }
 const drawEnd=(e:ReactPointerEvent<HTMLElement>)=>{
  const d=drawRef.current
  if(!d||d.pointer!==e.pointerId)return
  clearTimeout(d.timer);updateDraw(null)
  if(!d.active||e.type==='pointercancel')return
  swallowSlot.current=true;setTimeout(()=>{swallowSlot.current=false},0)
  onAddAt(d.day,clock(d.from),clock(Math.min(24*60-1,d.to)))
 }
 const slotTap=(day:string,h:number)=>(e:{clientY:number})=>{
  if(swallowSlot.current){swallowSlot.current=false;return}
  // Moving something (its menu's Move): the tap is its new time, to the quarter hour.
  if(moving?.drag){const at=Math.min(last*60-SNAP,Math.max(h*60,snap(minuteAt(day,e.clientY))));onDrop?.(moving.drag,day,clock(at));setMoving(null);return}
  onAddAt(day,clock(h*60))
 }

 // Items that overlap share their hour side by side.
 const lanes=(day:string)=>{
  const list=timed.filter(i=>i.day===day).map(i=>({item:i,...span(i)})).sort((a,b)=>a.from-b.from||b.to-a.to)
  const placed:{item:WeekItem;from:number;to:number;lane:number;of:number}[]=[]
  let group:typeof placed=[],groupEnd=-1
  const close=()=>{const of=Math.max(1,...group.map(g=>g.lane+1));for(const g of group)g.of=of;group=[]}
  for(const x of list){
   if(x.from>=groupEnd)close()
   const used=new Set(group.filter(g=>g.to>x.from).map(g=>g.lane));let lane=0;while(used.has(lane))lane++
   const p={...x,lane,of:1};placed.push(p);group.push(p);groupEnd=Math.max(groupEnd,x.to)
  }
  close()
  return placed
 }
 // "8 – 8:30 AM": the time range as Skylight writes it, the AM/PM once when both share it.
 const timeSpan=(from:string,to?:string)=>{if(!to)return classTime(from);const a=classTime(from),b=classTime(to),same=a.slice(-2)===b.slice(-2);return (same?a.slice(0,-3).replace(/:00$/,''):a.replace(/:00 /,' '))+' – '+b.replace(/:00 /,' ')}
 const weekday=(day:string)=>new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})
 const live=drag?.active?drag:null,landing=live?.landing
 const label=(i:WeekItem)=>i.title+(i.start?' · '+classTime(i.start)+(i.end?'–'+classTime(i.end):''):'')+' · '+dayLabel(i.day)
 // What's over steps back (dimmed), as Google Calendar does by default.
 const nowMin=today.getHours()*60+today.getMinutes()
 const over=(i:WeekItem)=>i.day<todayIso||(i.day===todayIso&&!!i.start&&span(i).to<=nowMin)
 const nowOn=(i:WeekItem)=>i.day===todayIso&&!!i.start&&minutes(i.start)<=nowMin&&span(i).to>nowMin
 const itemClass=(i:WeekItem,extra='')=>'week-item'+extra+(over(i)?' is-past':'')+(nowOn(i)?' is-now':'')+(i.important?' is-important':'')+(i.drag&&onDrop?' is-movable':'')+(live?.item.id===i.id?' is-dragging':'')
 return <div className={'week-grid'+(live?' is-dragging':'')} role="region" aria-label="Week" style={{'--days':days.length} as CSSProperties}>
  <div className="week-grid-row week-grid-head"><span className="week-grid-gutter" aria-hidden="true"/>{days.map(day=><button type="button" key={day} aria-pressed={day===selected} aria-label={dayLabel(day)} className={day===todayIso?'is-today':''} onClick={()=>onSelect(day)}><small>{weekday(day)}</small><strong>{Number(day.slice(-2))}</strong></button>)}</div>
  {moving&&<div className="week-grid-moving" role="status"><span>Tap a new time for “{moving.title}”</span><button type="button" onClick={()=>setMoving(null)}>Cancel</button></div>}
  <div className="week-grid-row week-grid-allday"><span className="week-grid-gutter">All day</span>{days.map(day=><div key={day} ref={el=>{if(el)allDayCells.current.set(day,el);else allDayCells.current.delete(day)}} className={'week-grid-allday-cell'+(landing&&landing.day===day&&landing.from===undefined?' is-drop-target':'')+(moving?' is-pickable':'')} onClick={moving?.drag?e=>{if(e.target!==e.currentTarget)return;onDrop?.(moving.drag!,day);setMoving(null)}:undefined}>{allDay.filter(i=>i.day===day).map(i=><button type="button" key={i.id} className={itemClass(i)} data-entry-id={i.id} style={{'--item-color':i.color,...toneVars(i.color)} as CSSProperties} aria-label={label(i)} onClick={open(i)} {...handlers(i)}>{i.important?'★ ':''}{i.title}{i.who&&<i className="week-item-who" aria-hidden="true">{i.who}</i>}</button>)}</div>)}</div>
  <div ref={body} className="week-grid-row week-grid-body" style={{'--hour':HOUR+'px'} as CSSProperties}>
   <div className="week-grid-gutter week-grid-hours">{hours.map(h=><span key={h}>{h%12||12}<small>{h<12||h===24?' am':' pm'}</small></span>)}</div>
   {days.map(day=><div key={day} ref={el=>{if(el)columns.current.set(day,el);else columns.current.delete(day)}} className={'week-grid-day'+(day===selected?' is-selected':'')+(day===todayIso?' is-today':'')} style={{height:hours.length*HOUR}} data-week-col={day} data-first={first} data-last={last} {...(onExternalDrop?{onDragOver:(e:ReactDragEvent<HTMLDivElement>)=>{if(![...e.dataTransfer.types].includes(PLAN_TYPE))return;e.preventDefault();e.dataTransfer.dropEffect='copy';const from=Math.min(last*60-60,Math.max(first*60,snap(minuteAt(day,e.clientY)-30)));setExt(x=>x&&x.day===day&&x.from===from?x:{day,from})},onDragLeave:(e:ReactDragEvent<HTMLDivElement>)=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setExt(x=>x?.day===day?null:x)},onDrop:(e:ReactDragEvent<HTMLDivElement>)=>{const payload=e.dataTransfer.getData(PLAN_TYPE);if(!payload)return;e.preventDefault();const from=Math.min(last*60-60,Math.max(first*60,snap(minuteAt(day,e.clientY)-30)));setExt(null);onExternalDrop(payload,day,clock(from))}}:{})}>
    {day===todayIso&&today.getHours()*60+today.getMinutes()>=first*60&&today.getHours()*60+today.getMinutes()<(first+hours.length)*60&&<div className="week-grid-now" aria-hidden="true" style={{top:(today.getHours()*60+today.getMinutes()-first*60)/60*HOUR}}><span>{classTime(clock(nowMin))}</span></div>}
    {hours.map(h=><button type="button" key={h} className={'week-grid-slot'+(moving?' is-pickable':'')} style={{top:(h-first)*HOUR}} aria-label={moving?'Move to '+classTime(clock(h*60))+' on '+dayLabel(day):'Add at '+classTime(clock(h*60))+' on '+dayLabel(day)} onClick={slotTap(day,h)} onPointerDown={drawBegin(day)} onPointerMove={drawMove} onPointerUp={drawEnd} onPointerCancel={drawEnd} onContextMenu={e=>{if(drawRef.current)e.preventDefault()}}><span aria-hidden="true">＋</span></button>)}
    {ext&&ext.day===day&&<div className="week-item-ghost is-incoming" aria-hidden="true" style={{top:(ext.from-first*60)/60*HOUR,height:HOUR-2} as CSSProperties}>{classTime(clock(ext.from))}</div>}
    {draw?.active&&draw.day===day&&<div className="week-item-ghost is-drawing" aria-hidden="true" style={{top:(draw.from-first*60)/60*HOUR,height:Math.max(22,(draw.to-draw.from)/60*HOUR-2)} as CSSProperties}>＋ {classTime(clock(draw.from))}–{classTime(clock(Math.min(24*60-1,draw.to)))}</div>}
    {lanes(day).map(({item,from,to,lane,of})=><button type="button" key={item.id} data-entry-id={item.id} className={itemClass(item,' week-item-timed'+(to-from<40?' is-short':'')+(to-from<25?' is-tiny':'')+(moving?.id===item.id?' is-picked':''))} style={{'--item-color':item.color,'--item-color-2':item.color2??item.color,...toneVars(item.color),top:(from-first*60)/60*HOUR,height:Math.max(22,(to-from)/60*HOUR-2),left:`calc(${lane/of*100}% + 2px)`,width:`calc(${100/of}% - 4px)`} as CSSProperties} aria-label={label(item)} onClick={open(item)} {...handlers(item)}><span className="week-item-title">{item.important?'★ ':''}{item.title}</span><small>{timeSpan(item.start!,item.end)}</small>{item.who&&<i className="week-item-who" aria-hidden="true">{item.who}</i>}{item.stretch&&onStretch&&to-from>=40&&<span className="week-item-grip" aria-hidden="true" onPointerDown={begin(item,'stretch')}/>}</button>)}
    {landing&&landing.day===day&&landing.from!==undefined&&<div className="week-item-ghost" aria-hidden="true" style={{'--item-color':live!.item.color,...toneVars(live!.item.color),top:(landing.from-first*60)/60*HOUR,height:Math.max(22,(landing.to!-landing.from)/60*HOUR-2)} as CSSProperties}>{classTime(clock(landing.from))}–{classTime(clock(Math.min(24*60-1,landing.to!)))}</div>}
   </div>)}
  </div>
  {menu&&(()=>{
   // The menu follows the item as its time changes (its own buttons nudge it).
   const it=items.find(i=>i.id===menu.item.id)??menu.item,timedMove=!!(it.start&&it.drag&&onDrop),from=it.start?minutes(it.start):0,to=it.start?span(it).to:0
   const shift=(by:number)=>{const at=Math.max(0,Math.min(24*60-SNAP,from+by));onDrop?.(it.drag!,it.day,clock(at))}
   const resize=(by:number)=>{const end=Math.max(from+SNAP,Math.min(24*60-1,to+by));onStretch?.(it.drag!,clock(end))}
   return <>
   <button type="button" className="week-menu-backdrop" aria-label="Close menu" onClick={()=>setMenu(null)}/>
   <div className="week-menu" role="menu" aria-label={it.title} style={{left:Math.max(8,Math.min(menu.x-100,window.innerWidth-208)),top:Math.max(8,Math.min(menu.y+8,window.innerHeight-(timedMove?290:170)))}}>
    <strong>{it.title}{it.start&&<small>{classTime(it.start)}{it.end?'–'+classTime(clock(Math.min(24*60-1,to))):''}</small>}</strong>
    {timedMove&&<div className="week-menu-time" role="group" aria-label="Time">
     <span>Time</span><button type="button" role="menuitem" aria-label="15 minutes earlier" onClick={()=>shift(-SNAP)}>−15</button><button type="button" role="menuitem" aria-label="15 minutes later" onClick={()=>shift(SNAP)}>+15</button>
    </div>}
    {timedMove&&it.stretch&&onStretch&&<div className="week-menu-time" role="group" aria-label="Length">
     <span>Length</span><button type="button" role="menuitem" aria-label="15 minutes shorter" disabled={to-from<=SNAP} onClick={()=>resize(-SNAP)}>−15</button><button type="button" role="menuitem" aria-label="15 minutes longer" onClick={()=>resize(SNAP)}>+15</button>
    </div>}
    <button type="button" role="menuitem" onClick={()=>{setMenu(null);if(onOpen)onOpen(it);else onSelect(it.day)}}>✏️ Edit</button>
    {it.drag&&onDrop&&<button type="button" role="menuitem" onClick={()=>{setMoving(it);setMenu(null)}}>↕️ Move to…</button>}
    {it.drag&&onDelete&&<button type="button" role="menuitem" className="is-danger" onClick={()=>{setMenu(null);onDelete(it)}}>🗑 Delete</button>}
   </div>
  </>})()}
 </div>
}
