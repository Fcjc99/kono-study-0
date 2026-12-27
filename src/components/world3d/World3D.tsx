import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react'
import {createPortal} from 'react-dom'
import {residents} from '../../store/islandFriends'
import {VOICES} from '../../store/friendStories'
import type {LookId} from '../../store/konoLooks'
import type {CareEvent} from '../../store/konoCare'
import {World,type Phase} from './world'
import './world3d.css'

const KEYS:Record<string,'up'|'down'|'left'|'right'>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right',W:'up',S:'down',A:'left',D:'right'}
/** KONO's fur in 3D for the colour it wears; an evolved form keeps the usual cream. */
const FUR:Partial<Record<string,number>>={sakura:0xffd3df,autumn:0xf7b578,ghost:0xeef3ff,rainbow:0xffe6f2,starry:0x6a70b8}
const POCKET:Record<string,[string,string,string]>={apple:['🍎','apple','apples'],peach:['🍑','peach','peaches'],shell:['🐚','shell','shells']}
const phaseAt=(h:number):Phase=>h>=6&&h<11?'morning':h>=11&&h<17?'afternoon':h>=17&&h<20?'evening':'night'

/** KONO's island in 3D (KONO › 3D island): walk KONO round a little diorama of the island with the stick or
 * the arrow keys, and talk to the friends who are out today. Fills the screen; Escape or Close goes back.
 * Loaded (with three.js) only when it's opened. */
export default function World3D({close,log,today,paint,now}:{close:()=>void;log:CareEvent[];today:string;paint:LookId|null;now:Date}){
 const ref=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null),world=useRef<World|null>(null),stick=useRef<HTMLDivElement>(null)
 const [near,setNear]=useState<string|null>(null),[say,setSay]=useState<{who:string;line:string}|null>(null),[knob,setKnob]=useState({x:0,y:0}),[pocket,setPocket]=useState<Record<string,number>>({}),[failed,setFailed]=useState(()=>{try{const c=document.createElement('canvas');return !(c.getContext('webgl2')||c.getContext('webgl'))}catch{return true}})
 const held=useRef(new Set<string>()),drag=useRef<number|null>(null)
 useEffect(()=>{
  const opener=document.activeElement as HTMLElement|null;ref.current?.showModal()
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduced'
  const month=now.getMonth(),winter=month===11||month<=1
  const friends=residents(log,today,null).map(f=>({id:f.id,name:f.name.split(' ')[0],lines:VOICES[f.id]?.chats??[]}))
  if(!failed)try{
   world.current=new World({canvas:canvas.current!,fur:FUR[paint??'']??0xfff3e2,phase:phaseAt(now.getHours()),winter,still,friends,onNear:setNear,onSay:(who,line)=>setSay({who,line}),onFind:(what,p)=>{setPocket(p);setSay({who:'',line:'KONO picked up '+(what==='apple'?'an apple':'a '+what)+'!'})}})
  }catch{window.setTimeout(()=>setFailed(true))}
  return ()=>{world.current?.dispose();world.current=null;opener?.focus()}
  // The world is built once for this visit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[])
 useEffect(()=>{if(!say)return;const t=window.setTimeout(()=>setSay(null),5200);return ()=>window.clearTimeout(t)},[say])
 useEffect(()=>{
  const k=held.current
  const send=()=>{const x=(k.has('right')?1:0)-(k.has('left')?1:0),y=(k.has('down')?1:0)-(k.has('up')?1:0);if(drag.current===null){world.current?.setSteer(x,y);setKnob({x:x*.7,y:y*.7})}}
  const down=(e:KeyboardEvent)=>{
   if(e.metaKey||e.ctrlKey||e.altKey)return
   if((e.key===' '||e.key==='e'||e.key==='E')&&!e.repeat){if(e.target instanceof HTMLButtonElement&&e.key===' ')return;e.preventDefault();world.current?.act();return}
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
 return createPortal(<dialog ref={ref} className="world3d" aria-label="KONO’s island in 3D" onCancel={e=>{e.preventDefault();close()}} onClose={close}>
  <canvas ref={canvas} className="w3-canvas" aria-label="KONO’s island. Walk with the arrow keys or the stick; press A or Space to talk to a friend in reach." role="img"/>
  {failed&&<p className="w3-failed">This device can’t show the 3D island. The island on the KONO page is still all yours.</p>}
  <button type="button" className="w3-close" onClick={close}>✕ Close</button>
  {say&&<p className="w3-say" role="status">{say.who&&<b>{say.who}</b>}{say.line}</p>}
  {Object.keys(pocket).length>0&&<p className="w3-pocket" aria-label={'In KONO’s pocket: '+Object.entries(pocket).map(([k,n])=>n+' '+(n===1?POCKET[k]?.[1]:POCKET[k]?.[2])).join(', ')}>
   {Object.entries(pocket).map(([k,n])=><span key={k} aria-hidden="true">{POCKET[k]?.[0]} {n}</span>)}
  </p>}
  <div ref={stick} className="w3-stick" aria-hidden="true"
   onPointerDown={e=>{drag.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);aim(e)}}
   onPointerMove={e=>{if(drag.current===e.pointerId)aim(e)}}
   onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={()=>{if(drag.current!==null)letGo()}}>
   <span className="w3-knob" style={{transform:`translate(${knob.x*34}px,${knob.y*34}px)`}}/>
  </div>
  <button type="button" className="w3-act" disabled={!near} onClick={()=>world.current?.act()} aria-label={near??'Nothing in reach'}>
   <span className="w3-act-key" aria-hidden="true">A</span><span>{near??'Walk up to a friend'}</span>
  </button>
 </dialog>,document.body)
}
