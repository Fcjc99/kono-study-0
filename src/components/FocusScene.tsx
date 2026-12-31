import {useEffect,useRef,useState} from 'react'
import type {LookId} from '../store/konoLooks'
import {lightAt} from '../store/konoWorld'
import type {Campfire,Doing} from './world3d/campfire'

/** The campfire behind the Focus timer (world3d/campfire), drawn at an easy pace so a long session is kind to the
 * battery. `onFail`: this device can't show it. */
export default function FocusScene({doing,company,friends,look,outfit,onFail}:{doing:Doing;company:number;friends:string[];look:LookId|null;outfit:string|null;onFail:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),scene=useRef<Campfire|null>(null),now=useRef({doing,company,friends,onFail}),[up,setUp]=useState(false)
 useEffect(()=>{now.current={doing,company,friends,onFail}})
 useEffect(()=>{
  let gone=false,raf=0,last=0,drawn=0;const el=canvas.current!,box=el.parentElement!,still=document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches,size=()=>scene.current?.resize(box.clientWidth,box.clientHeight),seen=new ResizeObserver(size)
  void import('./world3d/campfire').then(({Campfire})=>{
   if(gone)return
   const d=new Date(),n=now.current,c=scene.current=new Campfire(el,lightAt(d.getHours()),still,look,outfit,n.friends,d.getMonth());c.tell(n.doing,n.company,true);size();seen.observe(box);if(import.meta.env.DEV)Object.assign(window,{__fire:c})
   const frame=(t:number)=>{raf=requestAnimationFrame(frame);if(document.hidden||t-last<(still?1000:40)&&drawn>2)return;if(!c.draw(t))return;last=t;if(++drawn===2)setUp(true)}
   raf=requestAnimationFrame(frame)
  }).catch(()=>{if(!gone)now.current.onFail()})
  return ()=>{gone=true;cancelAnimationFrame(raf);seen.disconnect();scene.current?.dispose();scene.current=null}
 },[look,outfit])
 useEffect(()=>scene.current?.tell(doing,company),[company,doing])
 return <div className={'fm-scene'+(up?' is-up':'')} aria-hidden="true"><canvas ref={canvas}/></div>
}
