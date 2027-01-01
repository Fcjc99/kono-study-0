import {useEffect,useImperativeHandle,useRef,useState,type PointerEvent,type ReactNode,type Ref} from 'react'
import {lightAt} from '../store/konoWorld'
import type {Cue,Word} from '../store/tableCues'
import type {CardTable,Prop,TableView} from './world3d/cardTable'

/** What the game tells the table to show when something happens. */
export type TableHandle={cue:(c:Cue)=>void;tickle:(robot:number)=>void}
export type Tap={robot:number}|{lamp:number}|'pile'|'stack'

const ALL=[1,2,3,4]
/** The 3D table (world3d/cardTable) for KONO Seven and KONO Last Card, with each robot's label kept over its head.
 * Everything it shows is also in the labels, the message line and your own cards, so the picture itself is hidden from
 * screen readers. `onFail`: this device can't show it, and the flat table is used instead. */
export default function Table3D({ref,game,view,label,onFail,onTap,prop=null,bots=ALL}:{ref?:Ref<TableHandle>;game:'seven'|'last'|'tiles';/** A tap on a robot, the pile or the played cards: the same things have buttons below, so this is an extra */onTap?:(at:Tap)=>void;prop?:Prop|null;/** Which robots are here, in their seats */bots?:number[];view:TableView;label:(i:number)=>ReactNode;onFail:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),scene=useRef<CardTable|null>(null),now=useRef({view,onFail}),list=useRef<HTMLUListElement>(null),[up,setUp]=useState(false)
 const [word,setWord]=useState<(Word&{n:number})|null>(null),words=useRef<{n:number;jobs:number[]}>({n:0,jobs:[]})
 useImperativeHandle(ref,()=>({
  cue:c=>{scene.current?.pow(c.pows);const w=c.word,q=words.current;if(!w)return;for(const j of q.jobs)window.clearTimeout(j);const n=++q.n;q.jobs=[window.setTimeout(()=>setWord({...w,n}),w.at??0),window.setTimeout(()=>setWord(null),(w.at??0)+1250)]},
  tickle:i=>scene.current?.tickle(i),
 }),[])
 useEffect(()=>{const q=words.current;return()=>{for(const j of q.jobs)window.clearTimeout(j)}},[])
 const at=(e:{clientX:number;clientY:number})=>{const b=canvas.current!.getBoundingClientRect();return scene.current?.hit(e.clientX-b.left,e.clientY-b.top)??null}
 const point=(e:PointerEvent<HTMLCanvasElement>)=>{if(e.pointerType==='mouse'){const h=at(e);e.currentTarget.style.cursor=h&&(typeof h==='object'||view.invite==='both'||view.invite===h)?'pointer':''}}
 useEffect(()=>{now.current={view,onFail}})
 useEffect(()=>{
  let gone=false,raf=0,drawn=0,last=0
  const el=canvas.current!,box=el.parentElement!,still=document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches
  const size=()=>scene.current?.resize(box.clientWidth,box.clientHeight),seen=new ResizeObserver(size)
  void import('./world3d/cardTable').then(({CardTable})=>{
   if(gone)return
   const s=scene.current=new CardTable(el,game,lightAt(new Date().getHours()),still,bots,prop);s.tell(now.current.view);size();seen.observe(box)
   const frame=(t:number)=>{
    raf=requestAnimationFrame(frame);if(document.hidden||still&&drawn>2&&t-last<120||!s.draw(t))return;last=t
    // The labels follow the robots, and stay on the picture
    ;[...(list.current?.children??[])].forEach((li,i)=>{const p=s.label(i+1),half=(li as HTMLElement).offsetWidth/2+4;(li as HTMLElement).style.transform=`translate(${Math.max(half,Math.min(box.clientWidth-half,p.x)).toFixed(1)}px,${Math.max((li as HTMLElement).offsetHeight+4,p.y).toFixed(1)}px) translate(-50%,-100%)`})
    if(++drawn===2)setUp(true)
   }
   raf=requestAnimationFrame(frame)
  }).catch(()=>{if(!gone)now.current.onFail()})
  return()=>{gone=true;cancelAnimationFrame(raf);seen.disconnect();scene.current?.dispose();scene.current=null}
 },[game,bots,prop])
 useEffect(()=>scene.current?.tell(view),[view])
 return <div className={'table-3d'+(up?' is-ready':'')}>
  <canvas ref={canvas} aria-hidden="true" onPointerMove={onTap&&point} onClick={onTap&&(e=>{const h=at(e);if(h)onTap(h)})}/>
  {word&&<strong key={word.n} className={'table-word is-'+word.tone} aria-hidden="true">{word.text}</strong>}
  {!up&&<p className="table-setting" role="status">Setting the table…</p>}
  <ul className="table-labels" aria-label="Robots" ref={list}>{bots.map((_,k)=><li key={k}>{label(k+1)}</li>)}</ul>
 </div>
}
