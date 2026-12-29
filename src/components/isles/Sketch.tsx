import {useEffect,useRef,useState,type PointerEvent} from 'react'
import {picture,type Critter} from '../../store/lanternIsles'
import {gameSound} from '../../konoSounds'
import {haptic} from '../../game/haptics'
import {PENCILS,SHEET,inkLength,strokePath,type Art,type Stroke} from './strokes'

/** Sketching an animal, for real: draw on the paper with a finger, pen or mouse (a faint outline helps, or turn
 * it off), and lift the pencil when the animal looks up. Draw while it's looking and it hops off somewhere
 * else; the drawing always stays. Or KONO can draw it, which needs no drawing at all. `onMood` tells the stage
 * what the animal is doing. */
export type Mood='calm'|'ears'|'looking'
const TICK=50,GRACE=380,SETTLE=1100,ENOUGH=260,MAX_POINTS=4000
export default function Sketch({critter,sound,onMood,onSpook,onDone,onStop}:{critter:Critter;sound:boolean;onMood:(m:Mood)=>void;onSpook:()=>void;onDone:(art:Art|null)=>void;onStop:()=>void}){
 const [art,setArt]=useState<Art>([]),[color,setColor]=useState(0),[guide,setGuide]=useState(true)
 const [mood,setMood]=useState<Mood>('calm'),[wait,setWait]=useState(false),[auto,setAuto]=useState(false),[done,setDone]=useState(0)
 const live=useRef<Stroke|null>(null),line=useRef<SVGPathElement>(null),sheet=useRef<SVGSVGElement>(null),settling=useRef(false),self=useRef(false),fns=useRef({onMood,onSpook,onDone})
 useEffect(()=>{fns.current={onMood,onSpook,onDone}})
 /** The pencil comes up: what was drawn so far becomes a stroke. */
 const lift=()=>{const s=live.current;live.current=null;line.current?.setAttribute('d','');if(s)setArt(a=>[...a,s])}
 useEffect(()=>{
  let now:Mood='calm',left=1800,over=0,ink=0,over_=false,calmAt=0
  const to=(m:Mood,ms:number)=>{now=m;left=ms;setMood(m);fns.current.onMood(m)}
  const timer=window.setInterval(()=>{
   if(over_)return
   left-=TICK
   if(left<=0){if(now==='calm')to('ears',650);else if(now==='ears'){over=0;to('looking',800+critter.shy*150)}else to('calm',3400-critter.shy*450+Math.random()*1200)}
   if(settling.current&&(calmAt-=TICK)<=0){settling.current=false;setWait(false)}
   if(self.current){if(now==='calm'){ink=Math.min(1,ink+TICK/5200);setDone(ink);if(ink>=1){over_=true;haptic('success');gameSound('win',sound);fns.current.onMood('calm');fns.current.onDone(null)}}return}
   if(now!=='looking'||!live.current){over=0;return}
   over+=TICK
   if(over>GRACE){over=0;settling.current=true;calmAt=SETTLE;setWait(true);lift();haptic('tap');gameSound('nope',sound);fns.current.onSpook();to('calm',2400)}
  },TICK)
  return ()=>window.clearInterval(timer)
 },[critter,sound])
 const at=(e:{clientX:number;clientY:number})=>{const r=sheet.current!.getBoundingClientRect();return [Math.round((e.clientX-r.left)/r.width*SHEET.w),Math.round((e.clientY-r.top)/r.height*SHEET.h)]}
 const start=(e:PointerEvent<SVGSVGElement>)=>{
  if(settling.current||auto||!e.isPrimary||e.button>0)return
  e.preventDefault();try{e.currentTarget.setPointerCapture(e.pointerId)}catch{/* the pointer is already gone */}
  live.current={c:color,p:at(e)};line.current?.setAttribute('d',strokePath(live.current.p))
 }
 const move=(e:PointerEvent<SVGSVGElement>)=>{
  const s=live.current;if(!s||!e.isPrimary)return
  const all=e.nativeEvent.getCoalescedEvents?.()??[]
  for(const q of all.length?all:[e.nativeEvent]){const [x,y]=at(q),n=s.p.length;if(n<MAX_POINTS&&Math.hypot(x-s.p[n-2],y-s.p[n-1])>=2.5)s.p.push(x,y)}
  line.current?.setAttribute('d',strokePath(s.p))
 }
 const name=critter.name.toLowerCase(),enough=inkLength(art)>=ENOUGH
 return <div className={'sketch is-'+mood+(auto?' is-auto':'')} role="group" aria-label={'Sketching the '+name}>
  <p className="sketch-say" aria-live="polite">{auto?'KONO is drawing. Shh.':wait?'It hopped away! Your drawing is safe.':mood==='looking'?'It’s looking. Pencil up!':mood==='ears'?'It heard something…':enough?'Lovely. Keep going, or keep it as it is.':'Draw the '+name+'. Lift your pencil when it looks up.'}</p>
  <div className="sketch-page">
   {(guide||auto)&&<img className="sketch-faint" src={picture(critter.id)} alt=""/>}
   {auto?<><img className="sketch-lines" src={picture(critter.id)} alt="" style={{clipPath:`inset(0 ${100-done*100}% 0 0)`}}/><img className="sketch-pencil" src={picture('pencil')} alt="" style={{left:done*100+'%'}}/></>
   :<svg ref={sheet} className="drawing" viewBox={`0 0 ${SHEET.w} ${SHEET.h}`} role="img" aria-label="Your drawing paper" onPointerDown={start} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift} onContextMenu={e=>e.preventDefault()}>
    {art.map((s,i)=><path key={i} d={strokePath(s.p)} stroke={PENCILS[s.c][1]}/>)}<path ref={line} stroke={PENCILS[color][1]}/></svg>}
  </div>
  {!auto&&<div className="sketch-tools">
   <div className="sketch-pencils" role="radiogroup" aria-label="Pencil">{PENCILS.map(([label,c],i)=><button type="button" key={label} role="radio" aria-checked={color===i} aria-label={label} style={{['--pencil' as string]:c}} onClick={()=>setColor(i)}/>)}</div>
   <button type="button" disabled={!art.length} onClick={()=>setArt(a=>a.slice(0,-1))}>Undo</button>
   <button type="button" aria-pressed={guide} onClick={()=>setGuide(g=>!g)}>Outline</button>
   <button type="button" className="is-main" disabled={!enough} onClick={()=>{haptic('success');gameSound('win',sound);onMood('calm');onDone(art)}}>Keep it</button>
  </div>}
  <p className="sketch-more">{!auto&&<button type="button" onClick={()=>{lift();self.current=true;setAuto(true)}}>Let KONO draw</button>}<button type="button" onClick={onStop}>Leave it be</button></p>
 </div>
}
