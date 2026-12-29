import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import './isles.css'
import {CRITTERS,HARBOR,ISLES,LAST_PAGE,MATERIAL_NAMES,arriveEvent,artSrc,picture,hourOf,isOpen,lastPageEvent,progress,type Isle,type IsleId,type Material,type Point} from '../../store/lanternIsles'
import {localDay,type CareEvent} from '../../store/konoCare'
import {lightAt} from '../../store/konoWorld'
import {residents} from '../../store/islandFriends'
import type {ShopItem} from '../../store/konoCoins'
import {paintPose,type LookId} from '../../store/konoLooks'
import {playSfx} from '../../konoSounds'
import IslandPhoto from '../IslandPhoto'
import KonoFace from '../KonoFace'
import IsleStage,{type Carry} from './IsleStage'
import Journal from './Journal'
import SeaView from './SeaView'
import {readArt,saveArt,type Art} from './strokes'
import Talk from './Talk'

const EMPTY:Carry={bag:{},day:'',taken:[]}
/** What KONO is carrying stays on this device; what was picked up today starts over each morning. */
function useCarry(who:string,today:string){
 const key='kono-isles:'+who
 const [saved,setSaved]=useState<Carry>(()=>{try{const v=JSON.parse(localStorage.getItem(key)??'null') as Partial<Carry>|null;return v&&typeof v==='object'?{bag:v.bag&&typeof v.bag==='object'?v.bag:{},day:String(v.day??''),taken:Array.isArray(v.taken)?v.taken.map(String):[]}:EMPTY}catch{return EMPTY}})
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(saved))}catch{/* storage unavailable */}},[key,saved])
 const carry=useMemo<Carry>(()=>saved.day===today?saved:{bag:saved.bag,day:today,taken:[]},[saved,today])
 const set=useCallback((next:(c:Carry)=>Carry)=>setSaved(was=>next(was.day===today?was:{bag:was.bag,day:today,taken:[]})),[today])
 return [carry,set] as const
}
const quick=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches

/** The Lantern Isles (KONO › Explore): a chart of the sea, and the isles KONO sails to and walks about on.
 * Fills the screen; Escape goes back a step. Loaded only when it's opened. */
export default function LanternIsles({close,who,log,tasks,coins,owned,paint,outfit,sound,onEvent,onBuy}:{
 close:()=>void;who:string;log:CareEvent[];tasks:{done:boolean;completedAt?:string}[];coins:number;owned:Map<string,number>
 paint:LookId|null;outfit:string|null;sound:boolean;onEvent:(e:CareEvent)=>void;onBuy:(item:ShopItem)=>void
}){
 const ref=useRef<HTMLDialogElement>(null),[now,setNow]=useState(()=>new Date())
 useEffect(()=>{const opener=document.activeElement as HTMLElement|null;ref.current?.showModal();const t=window.setInterval(()=>setNow(new Date()),60_000);return()=>{window.clearInterval(t);opener?.focus()}},[])
 const today=localDay(now),hour=hourOf(now),light=lightAt(now.getHours()),done=useMemo(()=>progress(log),[log])
 const [carry,setCarry]=useCarry(who,today),[arts,setArts]=useState(()=>readArt(who))
 const keepArt=(critter:string,art:Art)=>{const next={...arts,[critter]:art};setArts(next);saveArt(who,next)}
 const [ashore,setAshore]=useState<IsleId|null>(null),[boat,setBoat]=useState<{at:Point;port:'home'|IsleId;left:boolean;sailing:boolean}>({at:HARBOR,port:'home',left:false,sailing:false}),[flat,setFlat]=useState(false),[charted,setCharted]=useState(done.lit),[journal,setJournal]=useState(false)
 const [story,setStory]=useState<'hello'|'last'|null>(()=>done.arrived.size?null:'hello'),timer=useRef(0),escapeRef=useRef<(()=>boolean)|null>(null),photoRef=useRef<(()=>HTMLCanvasElement|null)|null>(null),[photo,setPhoto]=useState<HTMLElement|null>(null)
 useEffect(()=>()=>window.clearTimeout(timer.current),[])
 const isle=ISLES.find(i=>i.id===ashore)??null
 useEffect(()=>{if(import.meta.env.DEV)Object.assign(window,{__isles:onEvent})},[onEvent])
 const land=(i:Isle)=>{if(!done.arrived.has(i.id))onEvent(arriveEvent(i.id,new Date()));setCharted(done.lit);setAshore(i.id);setBoat(b=>({...b,sailing:false}))}
 const sail=(i:Isle)=>{
  if(boat.sailing||!isOpen(i.id,done.lit))return
  setStory(null);playSfx('door',sound)
  const to={x:i.map.x+(i.map.x<.4?.13:i.map.x>.6?-.14:-.18),y:i.map.y+(i.map.x>.6?.17:.13)}
  if(quick()||(boat.at.x===to.x&&boat.at.y===to.y)){setBoat({at:to,port:i.id,left:false,sailing:false});land(i);return}
  setBoat({at:to,port:i.id,left:to.x<boat.at.x,sailing:true});timer.current=window.setTimeout(()=>land(i),2300)
 }
 const toMap=()=>{setAshore(null);setJournal(false);if(done.lit.size===ISLES.length&&!done.last)setStory('last')}
 const back=()=>{if(journal)setJournal(false);else if(escapeRef.current?.())return;else if(isle)toMap();else close()}
 const friends=useMemo(()=>residents(log,today,null),[log,today]),shift=Number(today.slice(8))
 // One of KONO's friends comes along; once the lantern is lit, a second one does too.
 const neighborsOn=(i:Isle)=>hour==='late'?[]:friends.map((_,k)=>friends[(shift+ISLES.indexOf(i)+k)%friends.length]).slice(0,done.lit.has(i.id)?2:1)
 const bag=(Object.entries(carry.bag) as [Material,number][]).filter(([m,n])=>n>0&&isle?.materials.includes(m))
 // The photo stands beside the isles, not in them, or its Escape would be taken for theirs
 return <>{createPortal(<dialog ref={ref} className={'isles light-'+light} aria-label="The Lantern Isles" onCancel={e=>{e.preventDefault();back()}} onClose={close}
  // A browser may close a dialog outright on a second quick Escape, so the key is handled here first.
  onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!e.repeat)back()}}}>
  {isle?<IsleStage key={isle.id} isle={isle} done={done} today={today} hour={hour} light={light} log={log} tasks={tasks} carry={carry} setCarry={setCarry} coins={coins} owned={owned} neighbors={neighborsOn(isle)} paint={paint} outfit={outfit} sound={sound} onEvent={onEvent} onBuy={onBuy} onArt={keepArt} onMap={toMap} busy={journal||!!photo} escapeRef={escapeRef} photoRef={photoRef} flat={flat} onFlat={()=>setFlat(true)}/>
  :<div className={'chart'+(flat?'':' is-3d')}>
   {!flat&&<SeaView light={light} paint={paint} outfit={outfit} lit={done.lit} was={charted} boat={boat} onFlat={()=>setFlat(true)}/>}
   <div className="chart-sea">{flat&&<img src="/garden/world/world-map.webp" alt="" draggable={false}/>}
    {ISLES.map(i=>{const open=isOpen(i.id,done.lit),lit=done.lit.has(i.id);return <button type="button" key={i.id} data-isle={i.id} className={'chart-isle is-'+i.id+(open?'':' is-fogged')+(lit?' is-lit':'')} style={{left:i.map.x*100+'%',top:i.map.y*100+'%'}} disabled={!open||boat.sailing} aria-label={open?'Sail to '+i.name:'An isle hidden in the fog'} onClick={()=>sail(i)}>
     {flat&&!open&&<span className="fog" aria-hidden="true"><i/><i/><i/><i/></span>}{flat&&lit&&<span className="chart-glow" aria-hidden="true"/>}
     {open&&<b>{i.name}</b>}</button>})}
    {flat&&<span className={'chart-boat'+(boat.sailing?' is-sailing':'')+(boat.left?' is-left':'')} style={{left:boat.at.x*100+'%',top:boat.at.y*100+'%'}} aria-hidden="true"><img src={artSrc('boat')} alt=""/><span className="chart-kono"><KonoFace pose={paintPose('/garden/kono/happy.webp',paint)} outfit={outfit} size={34}/></span></span>}
   </div>
   {!story&&<section className="chart-log" aria-label="Where to?">
    <h2>{done.lit.size===ISLES.length?'Every lantern is lit':'Where to?'}</h2>
    <ul>{ISLES.map(i=>{const open=isOpen(i.id,done.lit),all=CRITTERS.filter(c=>c.isle===i.id),n=all.filter(c=>done.drawn.has(c.id)).length;return <li key={i.id}><button type="button" disabled={!open||boat.sailing} onClick={()=>sail(i)}>
     <img src={picture(done.lit.has(i.id)?'lantern-lit':'lantern-out')} alt=""/><span><b>{open?i.name:'Hidden in the fog'}</b><small>{open?(done.lit.has(i.id)?'Lantern lit':'The lantern is dark')+', '+n+' of '+all.length+' animals sketched':'Light the lantern on '+ISLES[ISLES.indexOf(i)-1].name+' to see it'}</small></span></button></li>})}</ul>
   </section>}
   {story==='hello'&&<Talk who="A note tied to an old boat" art={picture('page')} diary close={()=>setStory(null)} actions={[{label:'Sail to '+ISLES[0].name,main:true,onClick:()=>sail(ISLES[0])}]}><p>There used to be lanterns on these isles, and nobody was ever lost. They’ve gone out, one by one. If you’re reading this, the boat is yours. Take the pencil too. W.</p></Talk>}
   {story==='last'&&<Talk who="The last page" art={picture('page')} diary close={()=>{onEvent(lastPageEvent(new Date()));setStory(null)}}><p>{LAST_PAGE}</p></Talk>}
  </div>}
  <nav className="isles-bar" aria-label="Explore">
   <button type="button" onClick={isle?toMap:close}>{isle?<><img src={picture('map')} alt=""/>Map</>:'Back home'}</button>
   {isle&&bag.length>0&&<ul className="isles-bag" aria-label="KONO is carrying">{bag.map(([m,n])=><li key={m} aria-label={n+' '+MATERIAL_NAMES[m][n===1?0:1]}><img src={picture('m-'+m)} alt=""/>{n}</li>)}</ul>}
   <span className="isles-tools">
   {isle&&!flat&&<button type="button" className="isles-camera" aria-label="Take a photo" title="Take a photo" onClick={()=>{const c=photoRef.current?.();if(!c)return;const box=document.createElement('div');box.append(c);playSfx('pop',sound);setPhoto(box)}}><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" stroke="#7a4130" strokeWidth="2" strokeLinejoin="round"><path d="M3.500 8.500C3.500 7 4.500 6 6 6h2.500L10 3.500h6L17.500 6H20c1.500 0 2.500 1 2.500 2.500V18c0 1.500-1 2.500-2.500 2.500H6C4.500 20.500 3.500 19.500 3.500 18z" fill="#ffcb57"/><circle cx="13" cy="13" r="4.300" fill="#fff8e8"/><circle cx="13" cy="13" r="1.600" fill="#7a4130" stroke="none"/></svg></button>}
   <button type="button" aria-haspopup="dialog" onClick={()=>setJournal(true)}><img src={picture('journal')} alt=""/>Journal</button></span>
  </nav>
  {journal&&<Journal done={done} arts={arts} start={isle?.id??[...ISLES].reverse().find(i=>isOpen(i.id,done.lit))!.id} close={()=>setJournal(false)}/>}
 </dialog>,document.body)}
  {photo&&createPortal(<IslandPhoto stage={photo} close={()=>setPhoto(null)}/>,document.body)}
 </>
}
