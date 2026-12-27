import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react'
import {hear,tell} from '../game/islandBus'
import './island-pad.css'

const KEYS:Record<string,'up'|'down'|'left'|'right'>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right',W:'up',S:'down',A:'left',D:'right'}
const typing=(t:EventTarget|null)=>t instanceof HTMLElement&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

/** Walk mode over the island: you are KONO. A thumb-stick (touch or mouse) or the arrow keys / WASD walk it
 * around; the action button (or Space / E) talks to the friend in reach, picks something up or opens the
 * parcel, and says which before you press it. Escape or Done hands KONO back to its own wandering. The
 * island side lives in game/scenes/Stage0Scene and game/systems/KonoMascotSystem, over game/islandBus. */
export default function IslandPad({asleep,onDone}:{asleep:boolean;onDone:()=>void}){
 const [near,setNear]=useState<string|null>(null),[moved,setMoved]=useState(false),[knob,setKnob]=useState({x:0,y:0})
 const stick=useRef<HTMLDivElement>(null),held=useRef(new Set<string>()),drag=useRef<number|null>(null)
 useEffect(()=>{
  tell('walking',true);const stop=hear('near',setNear)
  return ()=>{stop();tell('steer',null);tell('walking',false)}
 },[])
 // The camera: zoom in on the island and keep KONO in the middle, never showing past the island's edges.
 // It moves the same layer pinch-zoom does (.wb-sanctuary-zoom), so the game and the page's layers stay lined up.
 useEffect(()=>{
  if(asleep)return
  const el=document.querySelector<HTMLElement>('.wb-island .wb-sanctuary-zoom');if(!el)return
  const was=el.style.transform,still=matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduced'
  const zoom=matchMedia('(max-width:560px)').matches?1.9:1.5,clamp=(v:number,m:number)=>Math.max(-m,Math.min(m,v))
  let at={x:.5,y:.5},cur={z:1,x:0,y:0},raf=0
  const stop=hear('konoAt',p=>{at=p})
  const frame=()=>{
   const w=el.offsetWidth,h=el.offsetHeight,z=still?zoom:cur.z+(zoom-cur.z)*.08
   const x=clamp(-(at.x-.5)*w*z,(z-1)*w/2),y=clamp(-(at.y-.5)*h*z,(z-1)*h/2)
   cur={z,x:still?x:cur.x+(x-cur.x)*.14,y:still?y:cur.y+(y-cur.y)*.14}
   el.style.transform=`translate(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px) scale(${cur.z.toFixed(3)})`
   raf=requestAnimationFrame(frame)
  }
  raf=requestAnimationFrame(frame)
  return ()=>{cancelAnimationFrame(raf);stop();el.style.transform=was}
 },[asleep])
 useEffect(()=>{
  const k=held.current
  const send=()=>{const x=(k.has('right')?1:0)-(k.has('left')?1:0),y=(k.has('down')?1:0)-(k.has('up')?1:0);if(drag.current===null){tell('steer',x||y?{x,y}:null);setKnob({x:x*.7,y:y*.7})}if(x||y)setMoved(true)}
  const down=(e:KeyboardEvent)=>{
   if(typing(e.target)||e.metaKey||e.ctrlKey||e.altKey)return
   if(e.key==='Escape'){e.preventDefault();onDone();return}
   if((e.key===' '||e.key==='e'||e.key==='E')&&!e.repeat){if(e.target instanceof HTMLButtonElement&&e.key===' ')return;e.preventDefault();tell('act',null);return}
   const way=KEYS[e.key];if(!way)return
   e.preventDefault();if(!k.has(way)){k.add(way);send()}
  }
  const up=(e:KeyboardEvent)=>{const way=KEYS[e.key];if(way&&k.delete(way))send()}
  const off=()=>{if(k.size){k.clear();send()}}
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',off)
  return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',off)}
 },[onDone])
 const aim=(e:ReactPointerEvent)=>{
  const r=stick.current!.getBoundingClientRect(),rad=r.width/2
  let x=(e.clientX-(r.left+rad))/rad,y=(e.clientY-(r.top+rad))/rad;const len=Math.hypot(x,y);if(len>1){x/=len;y/=len}
  setKnob({x,y});tell('steer',{x,y});if(len>.2)setMoved(true)
 }
 const let_go=()=>{drag.current=null;setKnob({x:0,y:0});tell('steer',null)}
 if(asleep)return <div className="island-pad is-asleep" role="group" aria-label="Walk with KONO">
  <p className="ip-note">KONO is fast asleep. Come back for a walk in the morning.</p>
  <button type="button" className="ip-done" onClick={onDone}>OK</button>
 </div>
 return <div className="island-pad" role="group" aria-label="Walk with KONO">
  <p className={'ip-hint'+(moved?' is-gone':'')} aria-live="polite">{moved?'':'Walk with the stick or the arrow keys. Press the button near a friend.'}</p>
  <div ref={stick} className="ip-stick" aria-hidden="true"
   onPointerDown={e=>{drag.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);aim(e)}}
   onPointerMove={e=>{if(drag.current===e.pointerId)aim(e)}}
   onPointerUp={let_go} onPointerCancel={let_go} onLostPointerCapture={()=>{if(drag.current!==null)let_go()}}>
   <span className="ip-knob" style={{transform:`translate(${knob.x*34}px,${knob.y*34}px)`}}/>
  </div>
  <button type="button" className="ip-act" disabled={!near} onClick={()=>tell('act',null)} aria-label={near??'Nothing in reach'}>
   <span className="ip-act-key" aria-hidden="true">A</span><span className="ip-act-label">{near??'Walk up to a friend'}</span>
  </button>
  <button type="button" className="ip-done" onClick={onDone}>✓ Done walking</button>
 </div>
}
