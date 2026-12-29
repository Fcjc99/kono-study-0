import {useEffect,useRef,useState} from 'react'
import {ISLES,isOpen,type IsleId} from '../../store/lanternIsles'
import type {LookId} from '../../store/konoLooks'
import type {Light} from '../../store/konoWorld'
import type {SeaChart} from '../world3d/isles3d'
import Veil from './Veil'

const open=(lit:Set<IsleId>)=>new Set(ISLES.filter(i=>isOpen(i.id,lit)).map(i=>i.id))
/** The sea with every isle on it, in the round. The isles' buttons (in LanternIsles) are moved to where each one is. */
export default function SeaView({light,paint,outfit,lit,was,boat,onFlat}:{light:Light;paint:LookId|null;outfit:string|null;lit:Set<IsleId>;/** The lanterns lit when the chart was last looked at: fog that has lifted since slides off now */was:Set<IsleId>;boat:{port:'home'|IsleId;sailing:boolean};onFlat:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),chart=useRef<SeaChart|null>(null),[up,setUp]=useState(false),[tall]=useState(()=>window.innerHeight>window.innerWidth*1.05)
 const now=useRef({lit,was,boat,onFlat});useEffect(()=>{now.current={lit,was,boat,onFlat}})
 useEffect(()=>{
  let gone=false,raf=0,drawn=0;const el=canvas.current!,box=el.parentElement!,still=document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches
  const size=()=>chart.current?.resize(box.clientWidth,box.clientHeight),seen=new ResizeObserver(size)
  void import('../world3d/isles3d').then(({SeaChart})=>{
   if(gone)return
   const c=chart.current=new SeaChart(el,light,still,paint,outfit,tall),at=now.current;c.sail(at.boat.port,0);c.know(open(at.was),at.was);size();seen.observe(box)
   const buttons=[...box.querySelectorAll<HTMLElement>('.chart-isle')]
   const frame=(t:number)=>{
    raf=requestAnimationFrame(frame);if(document.hidden||!c.draw(t))return
    if(++drawn===2){setUp(true);c.know(open(now.current.lit),now.current.lit)}
    for(const b of buttons){const id=b.dataset.isle as IsleId,p=c.where(id),q=c.foot(id),to=`translate(${p.x.toFixed(0)}px,${p.y.toFixed(0)}px)`;if(b.style.transform!==to){b.style.transform=to;b.style.setProperty('--s',p.size.toFixed(0)+'px');b.style.setProperty('--foot',(q.y-p.y).toFixed(0)+'px')}}
   }
   raf=requestAnimationFrame(frame)
  }).catch(()=>{if(!gone)now.current.onFlat()})
  return ()=>{gone=true;cancelAnimationFrame(raf);seen.disconnect();chart.current?.dispose();chart.current=null}
 },[light,outfit,paint,tall])
 useEffect(()=>{if(boat.sailing)chart.current?.sail(boat.port,2200)},[boat])
 useEffect(()=>chart.current?.know(open(lit),lit),[lit])
 return <><canvas ref={canvas} className="isle-canvas" aria-hidden="true"/><Veil up={up} paint={paint}/></>
}
