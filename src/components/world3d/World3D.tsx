import {useCallback,useEffect,useRef,useState,type PointerEvent as ReactPointerEvent,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import FriendThanks from '../FriendThanks'
import IslandPhoto from '../IslandPhoto'
import {ambience} from '../isles/islesSound'
import {haptic} from '../../game/haptics'
import {gameSound} from '../../konoSounds'
import {FOUND_YOU,favorEvent,favorFor,keepsakeFor,residents,type Favor} from '../../store/islandFriends'
import {foundCounts,type Find} from '../../store/konoFinds'
import type {Friend} from '../../store/konoFriends'
import {favorsFor,VOICES} from '../../store/friendStories'
import type {LookId} from '../../store/konoLooks'
import type {CareEvent} from '../../store/konoCare'
import {World,type Moment,type Phase} from './world'
import './world3d.css'

const KEYS:Record<string,'up'|'down'|'left'|'right'>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right',W:'up',S:'down',A:'left',D:'right'}
/** KONO's fur in 3D for the colour it wears; an evolved form keeps the usual cream. */
const FUR:Partial<Record<string,number>>={sakura:0xffd3df,autumn:0xf7b578,ghost:0xeef3ff,rainbow:0xffe6f2,starry:0x6a70b8}
const seasonAt=(month:number)=>month===11||month<=1?'winter':month<=4?'spring':month<=7?'summer':'autumn'
const PLURAL:Record<string,string>={apple:'apples',peach:'peaches',shell:'shells',fish:'fish'}

/** What's in the pocket, drawn in the island's brown ink. */
const DRAWN:Record<string,ReactNode>={
 apple:<><path d="M12 8c-4-3-9 0-8 6 .7 4.500 3.500 7 5.500 7 1 0 1.500-.5 2.500-.5s1.500.5 2.500.5c2 0 4.800-2.500 5.500-7 1-6-4-9-8-6z" fill="#e2574c"/><path d="M12 8c0-2 .5-3.500 2-5" fill="none"/><path d="M13.500 5.500c1-2 3-2.500 5-2-.5 2-2.500 3-5 2z" fill="#8fb551"/></>,
 peach:<><path d="M12 7.500C6.500 5 3 9.500 4.200 14.500 5.200 18.500 9 21 12 21s6.800-2.500 7.800-6.500C21 9.500 17.500 5 12 7.500z" fill="#f7a57c"/><path d="M12 7.500c-1.800 3.500-1.500 7.500.5 10" fill="none"/><path d="M12 7c.5-3 3-4 6-3.500C17.500 6.500 15 8 12 7z" fill="#8fb551"/></>,
 shell:<><path d="M12 20 4 12.500C3 8 7 4 12 4s9 4 8 8.500z" fill="#ffc6d0"/><path d="M12 20V4.500M12 20 7.500 6M12 20l4.500-14M9.500 20.500h5" fill="none"/></>,
 fish:<><path d="M3 12c3-5.500 9.500-6.500 14-1l4-3.500v9L17 13c-4.500 5.500-11 4.500-14-1z" fill="#7fb0e0"/><circle cx="7.500" cy="11.300" r="1" fill="#7a4130" stroke="none"/><path d="M11.500 9c1 2 1 4 0 6" fill="none"/></>,
}
const Drawn=({kind}:{kind:string})=><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" stroke="#7a4130" strokeWidth="1.700" strokeLinejoin="round" strokeLinecap="round">{DRAWN[kind]}</svg>
const SOUND:Record<Moment,Parameters<typeof gameSound>[0]>={pick:'score',shake:'place',cast:'place',bite:'coin',catch:'win',miss:'nope',gift:'start'}

/** KONO's island in 3D (KONO › 3D island): walk KONO round a storybook version of the island with the stick or
 * the arrow keys. The friends who are out today are the same ones as on the KONO page, with the same favors
 * (store/islandFriends): doing one here saves the same keepsake. There's fruit to shake down, shells on the
 * beach and fish off the jetty, just for the visit. Fills the screen; Escape or Close goes back. Loaded (with
 * three.js) only when it's opened. */
export default function World3D({close,log,today,visitor,paint,now,phase,outfit,sound,onEvent,onSail,onHome,paused}:{
 close:()=>void;log:CareEvent[];today:string;visitor:string|null;paint:LookId|null;now:Date;phase:Phase;outfit:string|null;sound:boolean;onEvent:(e:CareEvent)=>void
 /** Off to the Lantern Isles in the boat */
 onSail:()=>void
 /** In at the cottage door: KONO's house */
 onHome:()=>void
 /** Something (KONO's house) is open over the island: the keys belong to it */
 paused:boolean
}){
 const ref=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null),world=useRef<World|null>(null),stick=useRef<HTMLDivElement>(null)
 const [near,setNear]=useState<{label:string;ready:boolean}|null>(null),[say,setSay]=useState<{who:string;line:string}|null>(null),[knob,setKnob]=useState({x:0,y:0}),[pocket,setPocket]=useState<Record<string,number>>({})
 const [failed,setFailed]=useState(()=>{try{const c=document.createElement('canvas');return !(c.getContext('webgl2')||c.getContext('webgl'))}catch{return true}})
 const [ready,setReady]=useState(false),[photo,setPhoto]=useState<HTMLElement|null>(null)
 // Who's about is settled when the visit starts, so nobody pops in or out half way through
 const [friends]=useState(()=>residents(log,today,visitor))
 const [favor,setFavor]=useState<Favor|null>(null),[got,setGot]=useState(0),[thanks,setThanks]=useState<{friend:Friend;keep:Find;fresh:boolean;count:number}|null>(null)
 const held=useRef(new Set<string>()),drag=useRef<number|null>(null),pinch=useRef(new Map<number,{x:number;y:number}>()),press=useRef<{id:number;x:number;y:number;at:number}|null>(null)
 const first=(f:Friend)=>f.name.split(' ')[0]

 const talk=useCallback((id:string)=>{
  const f=friends.find(x=>x.id===id);if(!f)return
  const ask=favor?null:favorFor(friends,id,log,today),chats=VOICES[id]?.chats??['Hello!']
  haptic('tap');gameSound(ask?'start':'place',sound)
  setSay({who:first(f),line:ask?ask.ask:favor?.friend.id===id?'You’re doing great!':chats[Math.floor(Math.random()*chats.length)]})
  if(ask){setGot(0);setFavor(ask)}
 },[favor,friends,log,sound,today])
 const count=useCallback((n:number)=>{
  if(!favor)return
  const f=favor.friend;setGot(n)
  if(n<favor.n){setSay(favor.kind==='seek'?{who:first(f),line:FOUND_YOU[(n-1)%FOUND_YOU.length]}:{who:'',line:n+' of '+favor.n+' '+favor.name+(favor.kind==='catch'?' caught.':' found.')});return}
  haptic('success');gameSound('big',sound)
  const found=foundCounts(log),keep=keepsakeFor(f.id,found,today)
  onEvent(favorEvent(f.id,keep,today,new Date()));setFavor(null);setSay(null);world.current?.cheer(f.id)
  const next={friend:f,keep,fresh:!found.has(keep.id),count:favorsFor(log,f.id)+1}
  window.setTimeout(()=>setThanks(next),900)
 },[favor,log,onEvent,sound,today])
 const moment=useCallback((what:Moment)=>{gameSound(SOUND[what],sound);haptic(what==='bite'||what==='catch'?'success':'tap')},[sound])
 // The world is built once; it always calls the newest of these
 const live=useRef({talk,count,moment,onSail,onHome,busy:false})
 useEffect(()=>{live.current={talk,count,moment,onSail,onHome,busy:!!thanks||!!photo||paused};if(world.current)world.current.paused=!!photo||paused},[paused,photo,talk,count,moment,onSail,onHome,thanks])

 useEffect(()=>{
  const opener=document.activeElement as HTMLElement|null;ref.current?.showModal();canvas.current?.focus()
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduced'
  // One frame first, so the "drawing" card is up while the island is painted
  let soon=0
  const start=()=>{if(!failed)try{
   world.current=new World({canvas:canvas.current!,fur:FUR[paint??'']??0xffe3bd,phase,season:seasonAt(now.getMonth()),still,friends:friends.map(f=>({id:f.id,name:first(f)})),
    onNear:(label,ready)=>setNear(label?{label,ready}:null),onSay:(who,line)=>setSay({who,line}),onTalk:id=>live.current.talk(id),onGot:n=>live.current.count(n),onPocket:setPocket,onSail:()=>live.current.onSail(),onHome:()=>live.current.onHome(),onReady:()=>setReady(true),outfit,onMoment:m=>live.current.moment(m)})
   if(import.meta.env.DEV)Object.assign(window,{__world3d:world.current})
  }catch{setFailed(true)}}
  soon=requestAnimationFrame(()=>{soon=requestAnimationFrame(start)})
  return ()=>{cancelAnimationFrame(soon);world.current?.dispose();world.current=null;opener?.focus()}
  // The world is built once for this visit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[])
 useEffect(()=>{world.current?.setFavor(favor?{friend:favor.friend.id,kind:favor.kind,thing:favor.thing,n:favor.n}:null)},[favor])
 const asking=friends.filter(f=>favorFor(friends,f.id,log,today)).map(f=>f.id).join()
 useEffect(()=>{world.current?.setAsks(favor?[]:asking.split(','))},[asking,favor,ready])
 // Waves (or wind over the snow), quietly, while the island is on screen
 useEffect(()=>{
  if(!sound||failed)return
  let stop:(()=>void)|null=null
  const play=()=>{if(document.hidden){stop?.();stop=null}else stop??=ambience(seasonAt(now.getMonth())==='winter'?'snow':'beach')}
  play();document.addEventListener('visibilitychange',play)
  return ()=>{document.removeEventListener('visibilitychange',play);stop?.()}
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the season doesn't change during a visit
 },[sound,failed])
 useEffect(()=>{if(!say)return;const t=window.setTimeout(()=>setSay(null),Math.max(4200,say.line.length*85));return ()=>window.clearTimeout(t)},[say])
 useEffect(()=>{
  const k=held.current
  const send=()=>{const x=(k.has('right')?1:0)-(k.has('left')?1:0),y=(k.has('down')?1:0)-(k.has('up')?1:0);if(drag.current===null){world.current?.setSteer(x,y);setKnob({x:x*.7,y:y*.7})}}
  const down=(e:KeyboardEvent)=>{
   if(e.metaKey||e.ctrlKey||e.altKey||live.current.busy)return
   if((e.key===' '||e.key==='e'||e.key==='E')&&!e.repeat){if(e.target instanceof HTMLButtonElement&&e.key===' ')return;e.preventDefault();world.current?.act();return}
   if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();world.current?.zoomBy(e.key==='-'?1.12:.89);return}
   const way=KEYS[e.key];if(!way)return
   e.preventDefault();if(!k.has(way)){k.add(way);send()}
  }
  const up=(e:KeyboardEvent)=>{const way=KEYS[e.key];if(way&&k.delete(way))send()}
  const off=()=>{if(k.size){k.clear();send()}}
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',off)
  return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',off)}
 },[])
 const aim=(e:ReactPointerEvent)=>{
  const r=stick.current!.getBoundingClientRect(),rad=r.width/2
  let x=(e.clientX-(r.left+rad))/rad,y=(e.clientY-(r.top+rad))/rad;const len=Math.hypot(x,y);if(len>1){x/=len;y/=len}
  setKnob({x,y});world.current?.setSteer(x,y)
 }
 const letGo=()=>{drag.current=null;setKnob({x:0,y:0});world.current?.setSteer(0,0)}
 // Two fingers on the island bring it nearer or further
 const spread=(e:ReactPointerEvent)=>{
  const p=pinch.current;if(!p.has(e.pointerId))return
  const width=()=>{const [a,b]=[...p.values()];return b?Math.hypot(a.x-b.x,a.y-b.y):0},was=width();p.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(p.size===2&&was>20)world.current?.zoomBy(was/Math.max(20,width()))
 }
 const lift=(e:ReactPointerEvent)=>pinch.current.delete(e.pointerId)
 // A quick tap (not a pinch or a drag) sends KONO there
 const tapped=(e:ReactPointerEvent)=>{
  const p=press.current;press.current=null
  if(!p||p.id!==e.pointerId||e.timeStamp-p.at>500||Math.hypot(e.clientX-p.x,e.clientY-p.y)>14)return
  const r=e.currentTarget.getBoundingClientRect();world.current?.tap((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
 }
 const things=Object.entries(pocket)
 return <>{createPortal(<dialog ref={ref} className="world3d" aria-label="KONO’s island in 3D" onCancel={e=>{e.preventDefault();close()}} onClose={close}>
  <canvas ref={canvas} className="w3-canvas" tabIndex={-1} aria-label="KONO’s island. Tap where KONO should go, or walk with the arrow keys or the stick; press A or Space to do what the button says." role="img" onWheel={e=>world.current?.zoomBy(Math.exp(e.deltaY*.0012))}
   onPointerDown={e=>{pinch.current.set(e.pointerId,{x:e.clientX,y:e.clientY});press.current=pinch.current.size===1?{id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp}:null}} onPointerMove={spread} onPointerUp={e=>{tapped(e);lift(e)}} onPointerCancel={lift} onPointerLeave={lift}/>
  {failed&&<p className="w3-failed">This device can’t show the 3D island. The island on the KONO page is still all yours.</p>}
  {!ready&&!failed&&<div className="w3-loading" role="status"><img src="/garden/kono/excited.webp" alt=""/><p>Drawing the island…</p></div>}
  <button type="button" className="w3-close" onClick={close}>✕ Close</button>
  {ready&&!failed&&<button type="button" className="w3-camera" aria-label="Take a photo" title="Take a photo" onClick={()=>{const c=world.current?.photo();if(!c)return;const box=document.createElement('div');box.append(c);gameSound('place',sound);setPhoto(box)}}>
   <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" stroke="#7a4130" strokeWidth="2" strokeLinejoin="round"><path d="M3.500 8.500C3.500 7 4.500 6 6 6h2.500L10 3.500h6L17.500 6H20c1.500 0 2.500 1 2.500 2.500V18c0 1.500-1 2.500-2.500 2.500H6C4.500 20.500 3.500 19.500 3.500 18z" fill="#ffcb57"/><circle cx="13" cy="13" r="4.300" fill="#fff8e8"/><circle cx="13" cy="13" r="1.600" fill="#7a4130" stroke="none"/></svg>
  </button>}
  <div className="w3-top">
   {things.length>0&&<p className="w3-pocket" role="img" aria-label={'In KONO’s pocket: '+things.map(([k,n])=>n+' '+(n===1?k:PLURAL[k])).join(', ')}>{things.map(([k,n])=><span key={k}><Drawn kind={k}/>{n}</span>)}</p>}
   {favor&&<div className="w3-favor" role="group" aria-label={first(favor.friend)+'’s favor'}>
    <p><b>{favor.kind==='seek'?'Find '+first(favor.friend):(favor.kind==='catch'?'Catch ':'Find ')+favor.name}</b><span className="w3-dots" role="img" aria-label={got+' of '+favor.n}>{Array.from({length:favor.n},(_,i)=><i key={i} className={i<got?'is-got':''}/>)}</span></p>
    <button type="button" aria-label="Not now" onClick={()=>{setFavor(null);setSay(null)}}>×</button>
   </div>}
  </div>
  <div className="w3-say-spot" role="status">{say&&<p key={say.who+say.line} className="w3-say">{say.who&&<b>{say.who}</b>}{say.line}</p>}</div>
  {!failed&&ready&&<><div ref={stick} className="w3-stick" aria-hidden="true"
   onPointerDown={e=>{drag.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);aim(e)}}
   onPointerMove={e=>{if(drag.current===e.pointerId)aim(e)}}
   onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={()=>{if(drag.current!==null)letGo()}}>
   <span className="w3-knob" style={{transform:`translate(${knob.x*34}px,${knob.y*34}px)`}}/>
  </div>
  <button type="button" className="w3-act" disabled={!near?.ready} onClick={()=>world.current?.act()} aria-label={near?.label??'Nothing in reach'}>
   <span>{near?.label??(asking&&!favor?'Find a friend with a !':'Tap to walk')}</span><span className="w3-act-key" aria-hidden="true">A</span>
  </button></>}
 </dialog>,document.body)}
 {photo&&createPortal(<IslandPhoto stage={photo} close={()=>setPhoto(null)}/>,document.body)}
 {thanks&&createPortal(<FriendThanks {...thanks} close={()=>setThanks(null)}/>,document.body)}</>
}
