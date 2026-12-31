import {useEffect,useRef,type CSSProperties} from 'react'
import '../alive.css'
import {motionOn} from '../motionCore'
import {poseSheet,type LookId} from '../store/konoLooks'

export type TrailStop={id:string;done:boolean;bud:number}
/** Where KONO stood last time (this visit), so finishing something elsewhere still ends in a hop here. */
const stood=new Map<string,number>()
const MOST=9

/** Today as a little game: a stepping stone for each thing due today, across the water to the lighthouse. Every finished
 * one hops KONO a stone further, and grows its class's flower on the stone behind. All done lights the lighthouse. It
 * reads the day as it is; nothing about it is saved, and nothing is lost by stopping halfway. */
export default function TodayTrail({stops,day,look}:{stops:TrailStop[];day:string;look:LookId|null}){
 const kono=useRef<HTMLSpanElement>(null),ring=useRef<HTMLElement>(null)
 const count=stops.length,done=stops.filter(s=>s.done).length,left=count-done
 // A long day shows the part of the trail around KONO.
 const from=Math.max(0,Math.min(count-MOST,done-3)),shown=[...stops].sort((a,b)=>Number(b.done)-Number(a.done)).slice(from,from+MOST)
 const spots=shown.length+2,at=left?done-from:spots-1
 const place=(i:number)=>({'--x':8+i*84/(spots-1)+'%','--y':(i===0||i===spots-1?80:i%2?90:76)+'px','--i':i}) as CSSProperties
 const w=Math.max(24,Math.min(50,Math.round(300/spots)))
 useEffect(()=>{
  const was=stood.get(day);stood.set(day,done)
  const el=kono.current,sea=el?.parentElement
  if(was===undefined||was===done||!el||!sea||!motionOn())return
  const before=Math.max(0,Math.min(spots-1,was-from)),dx=(before-at)*(sea.clientWidth*.84/(spots-1)),y=(i:number)=>i===0||i===spots-1?80:i%2?90:76,dy=y(before)-y(at)
  const jump=el.animate([
   {transform:`translate(${dx}px,${dy}px) scale(1)`},{transform:`translate(${dx}px,${dy}px) scale(1.14,.8)`,offset:.16},
   {transform:`translate(${dx/2}px,${dy/2-44}px) scale(.94,1.1) rotate(${dx<0?10:-10}deg)`,offset:.52},
   {transform:'translate(0,0) scale(1.16,.8)',offset:.82},{transform:'none'},
  ],{duration:900,delay:260,easing:'ease-in-out',fill:'backwards'})
  const splash=ring.current?.animate([{transform:'scale(.4)',opacity:.9},{transform:'scale(1.5)',opacity:0}],{duration:620,delay:980,easing:'ease-out'})
  return()=>{jump.cancel();splash?.cancel()}
 },[day,done]) // eslint-disable-line react-hooks/exhaustive-deps -- only when something is finished (or reopened)
 return <section className={'today-trail'+(left?'':' is-lit')+(at<spots/2?' is-early':'')} aria-label="Today’s trail">
  <p>{!left?'You made it! The lighthouse is lit.':done?left+(left===1?' more hop':' more hops')+' to the lighthouse':'Finish one thing and KONO hops along'}</p>
  <i className="trail-water" aria-hidden="true"/>
  <div role="img" aria-label={done+' of '+count+' stepping stones crossed'}>
   <span className="trail-stone is-done" style={{...place(0),'--w':w+'px'} as CSSProperties}/>
   {shown.map((s,i)=><span key={s.id} className={'trail-stone'+(s.done?' is-done':i===done-from?' is-next':'')} style={{...place(i+1),'--w':w+'px','--k':s.bud} as CSSProperties}>{s.done?(i+1!==at&&<i/>):<span>{from+i+1}</span>}</span>)}
   <svg className="trail-end" style={place(spots-1)} viewBox="0 0 58 86" aria-hidden="true" stroke="#7a4130" strokeWidth="2.5" strokeLinejoin="round">
    <path className="beam" d="M29 19L-90 -8V46Z" fill="#fff3a0" stroke="none"/>
    <ellipse cx="29" cy="74" rx="27" ry="10" fill="#a9d95f"/><path d="M20 72L23 28H35L38 72Z" fill="#fffaf0"/><path d="M21.500 56L22.600 43H35.700L36.800 56Z" fill="#ef6256"/><rect x="22" y="13" width="14" height="14" rx="2" fill={left?'#b9cbd6':'#ffe65c'}/><path d="M18 14L29 3L40 14Z" fill="#ef6256"/><path d="M19 28H39" strokeLinecap="round"/>
   </svg>
   <i className="trail-ring" ref={ring} style={place(at)}/>
   <span className="trail-kono" ref={kono} style={place(at)}><i style={look?{backgroundImage:`url(${poseSheet(look)})`}:undefined}/></span>
  </div>
 </section>
}
