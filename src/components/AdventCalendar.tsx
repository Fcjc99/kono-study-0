import {useState} from 'react'
import {ADVENT,adventDay,doorState,giftEmoji,giftText,openedDoors,type AdventDoor} from '../store/advent'
import type {CareEvent} from '../store/konoCare'
import './advent.css'

/** KONO's advent calendar on KONO's page in December: 25 doors in a grid. Doors still to come are shut,
 * today's opens once something is finished, earlier ones can always be opened. Opening one plays a small
 * unwrap and shows what was inside; the parent saves it (store/advent doorEvents). */
export default function AdventCalendar({log,today,finishedToday,onOpen}:{log:CareEvent[];today:string;finishedToday:boolean;onOpen:(door:AdventDoor)=>void}){
 const opened=openedDoors(log,today),day=adventDay(today)
 const [popped,setPopped]=useState<number|null>(null)
 const [collapsed,setCollapsed]=useState(()=>{try{return localStorage.getItem('kono-advent-collapsed')==='1'}catch{return false}})
 const toggle=()=>setCollapsed(c=>{try{localStorage.setItem('kono-advent-collapsed',c?'0':'1')}catch{/* fine */}return !c})
 const ready=ADVENT.filter(d=>doorState(d.day,today,opened,finishedToday)==='ready').length
 const todayState=day?doorState(day,today,opened,finishedToday):'open'
 const status=ready?(ready===1?'A door is ready to open!':ready+' doors are ready to open!'):todayState==='waiting'?'Finish one thing today and door '+day+' opens.':day&&day<25?'All caught up. Come back tomorrow for door '+(day+1)+'.':day===25?'Merry Christmas from KONO! 🎄':'Every door is open. See you next December!'
 const open=(door:AdventDoor)=>{setPopped(door.day);onOpen(door)}
 return <section className={'wb-panel advent'+(collapsed?' is-collapsed':'')} aria-label="KONO's advent calendar">
  <div className="advent-head">
   <img src="/garden/kono/excited.webp" alt="" aria-hidden="true" width={44} height={44}/>
   <div><h2>KONO’s advent calendar</h2><p aria-live="polite">{status}</p></div>
   <button type="button" className="advent-toggle" aria-expanded={!collapsed} onClick={toggle}>{collapsed?'Show':'Hide'}</button>
  </div>
  {!collapsed&&<ol className="advent-grid">{ADVENT.map(door=>{
   const state=doorState(door.day,today,opened,finishedToday),isToday=door.day===day
   const label='Door '+door.day+(state==='open'?', opened: '+giftText(door.gift):state==='ready'?', ready to open':state==='waiting'?', opens when you finish something today':', opens on December '+door.day)
   return <li key={door.day} className={'advent-door is-'+state+(isToday?' is-today':'')+(door.day>=24?' is-big':'')+(popped===door.day?' is-popped':'')}>
    {state==='ready'?<button type="button" aria-label={'Open door '+door.day} onClick={()=>open(door)}><b>{door.day}</b><span aria-hidden="true">{door.emoji}</span></button>
     :<div role="img" aria-label={label}>{state==='open'?<><span className="advent-gift" aria-hidden="true">{giftEmoji(door.gift)}</span><small>{door.day}</small></>:<><b>{door.day}</b><span aria-hidden="true">{state==='waiting'?'⏳':door.emoji}</span></>}</div>}
   </li>})}</ol>}
 </section>
}
