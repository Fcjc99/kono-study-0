import {useCallback,useEffect,useImperativeHandle,useRef,useState,type CSSProperties,type PointerEvent,type ReactNode,type Ref} from 'react'
import {lightAt} from '../store/konoWorld'
import TableIntro from './TableIntro'
import {RobotFace} from './CardRobots'
import {ROBOTS} from '../store/cardRobots'
import './mahjong.css'
import TableFaces,{Feeling,FriendSays,type Reply} from './TableFaces'
import {chatter,type Cue,type Word} from '../store/tableCues'
import type {CardTable,Prop,TableView} from './world3d/cardTable'

/** What the game tells the table to show when something happens. */
export type TableHandle={cue:(c:Cue)=>void;tickle:(robot:number)=>void}
export type Tap={robot:number}|{lamp:number}|'pile'|'stack'

const ALL=[1,2,3,4]
/** The 3D table (world3d/cardTable) for KONO Seven and KONO Last Card, with each robot's label kept over its head.
 * Everything it shows is also in the labels, the message line and your own cards, so the picture itself is hidden from
 * screen readers. `onFail`: this device can't show it, and the flat table is used instead. */
/** A big moment goes right across the table, with the face of whoever it is. */
const CutIn=({word,bot}:{word:string;bot:number})=><div className="mah-call is-cut" style={{'--tone':bot?TONE[bot-1]:'#ffcb57'} as CSSProperties} aria-hidden="true"><div><span className="call-face">{bot?<RobotFace i={bot} mood="happy"/>:<Feeling k="cheer"/>}<small>{bot?ROBOTS[bot-1].name:'You'}</small></span><b>{word}</b></div></div>
const TONE=['#8fd0f5','#ffae6b','#ff9ccc','#9fdc7a']
const calm=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches
export default function Table3D({ref,game,view,label,onFail,onTap,prop=null,bots=ALL,sound}:{sound:boolean;ref?:Ref<TableHandle>;game:'seven'|'last'|'tiles';/** A tap on a robot, the pile or the played cards: the same things have buttons below, so this is an extra */onTap?:(at:Tap)=>void;prop?:Prop|null;/** Which robots are here, in their seats */bots?:number[];view:TableView;label:(i:number)=>ReactNode;onFail:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),scene=useRef<CardTable|null>(null),now=useRef({view,onFail}),list=useRef<HTMLUListElement>(null),[up,setUp]=useState(false)
 const [reply,setReply]=useState<Reply|null>(null)
 // Their words stay on the picture: they start or end at the name of whoever's near the side
 const sideOf=useCallback((seat:number):Reply['side']=>{const x=Number((list.current?.children[seat-1] as HTMLElement|undefined)?.dataset.at?.split(' ')[0]??0)/(list.current?.clientWidth||1);return x<.3?'left':x>.7?'right':'mid'},[])
 const talk=useRef<{n:number;jobs:number[]}>({n:0,jobs:[]})
 const [word,setWord]=useState<(Word&{n:number;to?:{x:number;y:number}})|null>(null),words=useRef<{n:number;jobs:number[];cut:number}>({n:0,jobs:[],cut:0})
 useImperativeHandle(ref,()=>({
  cue:c=>{scene.current?.pow(c.pows)
   // A friend says something about it (at the mahjong table they have words of their own)
   const t=talk.current,said=game==='tiles'?null:chatter(c,t.n);if(said){t.n++;for(const j of t.jobs)window.clearTimeout(j);t.jobs=[window.setTimeout(()=>setReply({seat:said.seat,text:said.text,mood:said.sad?'sad':'happy',side:sideOf(said.seat)}),said.at+80),window.setTimeout(()=>setReply(null),said.at+1750)]}
   const w0=c.word,q=words.current;if(!w0)return
   // Nothing talks over a big moment but another one
   const t0=performance.now();if(w0.cut!==undefined)q.cut=t0+(w0.at??0)+1600;else if(t0<q.cut)return;
   // A word for someone flies to their name at the end
   const li=w0.seat?list.current?.children[w0.seat-1] as HTMLElement|undefined:undefined,box=canvas.current?.parentElement?.getBoundingClientRect(),r=li?.getBoundingClientRect(),w={...w0,to:r&&box?{x:r.left+r.width/2-box.left-box.width/2,y:r.top+r.height/2-box.top-box.height*.44}:w0.seat===0&&box?{x:0,y:box.height*.56}:undefined};for(const j of q.jobs)window.clearTimeout(j);const n=++q.n;q.jobs=[window.setTimeout(()=>setWord({...w,n}),w.at??0),window.setTimeout(()=>setWord(null),(w.at??0)+(w.tone==='banner'?1900:w.cut!==undefined?1600:1250))]},
  tickle:i=>scene.current?.tickle(i),
 }),[game,sideOf])
 useEffect(()=>{const q=words.current,t=talk.current;return()=>{for(const j of [...q.jobs,...t.jobs])window.clearTimeout(j)}},[])
 // Who's playing, until the table is ready (and a moment to read it); never for long
 const [intro,setIntro]=useState(()=>!calm()),[out,setOut]=useState(false),born=useRef(0)
 useEffect(()=>{born.current=performance.now();const t=window.setTimeout(()=>setOut(true),4200);return()=>window.clearTimeout(t)},[])
 useEffect(()=>{if(!up)return;const t=window.setTimeout(()=>setOut(true),Math.max(0,1250-(performance.now()-born.current)));return()=>window.clearTimeout(t)},[up])
 useEffect(()=>{if(!out)return;const t=window.setTimeout(()=>setIntro(false),520);return()=>window.clearTimeout(t)},[out])
 const at=(e:{clientX:number;clientY:number})=>{const b=canvas.current!.parentElement!.getBoundingClientRect();return scene.current?.hit(e.clientX-b.left,e.clientY-b.top)??null}
 const point=(e:PointerEvent<HTMLDivElement>)=>{if(e.pointerType==='mouse'){const h=at(e);e.currentTarget.style.cursor=h&&(typeof h==='object'||view.invite==='both'||view.invite===h)?'pointer':''}}
 useEffect(()=>{now.current={view,onFail}})
 useEffect(()=>{
  let gone=false,raf=0,drawn=0,last=0
  const el=canvas.current!,box=el.parentElement!,still=document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches
  const size=()=>{const r=box.getBoundingClientRect(),c=el.getBoundingClientRect();scene.current?.frame(r.left-c.left,r.top-c.top,r.width,r.height,c.width,c.height)},seen=new ResizeObserver(size)
  void import('./world3d/cardTable').then(({CardTable})=>{
   if(gone)return
   const s=scene.current=new CardTable(el,game,lightAt(new Date().getHours()),still,bots,prop);s.tell(now.current.view);size();seen.observe(box)
   const frame=(t:number)=>{
    raf=requestAnimationFrame(frame);if(document.hidden||still&&drawn>2&&t-last<120)return
    if(drawn<9||drawn%12===0)size()
    if(!s.draw(t))return
    last=t
    // The labels follow the friends, and stay on the picture. (All the reading first, then the writing; and only when they've moved.)
    const all=[...(list.current?.children??[])] as HTMLElement[],wide=box.clientWidth,sizes=all.map(li=>[li.offsetWidth/2+4,li.offsetHeight+4])
    all.forEach((li,i)=>{const p=s.label(i+1),x=Math.max(sizes[i][0],Math.min(wide-sizes[i][0],p.x)),y=Math.max(sizes[i][1],p.y),was=li.dataset.at?.split(' ').map(Number);if(was&&Math.abs(was[0]-x)<.7&&Math.abs(was[1]-y)<.7)return;li.dataset.at=x+' '+y;li.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`})
    if(++drawn===2)setUp(true)
   }
   raf=requestAnimationFrame(frame)
  }).catch(()=>{if(!gone)now.current.onFail()})
  return()=>{gone=true;cancelAnimationFrame(raf);seen.disconnect();scene.current?.dispose();scene.current=null}
 },[game,bots,prop])
 useEffect(()=>scene.current?.tell(view),[view])
 // Thinking it over? Somebody says there's no hurry (once a turn).
 const yours=view.active===0
 useEffect(()=>{if(!yours)return;const t=talk.current,a=window.setTimeout(()=>{const n=t.n++;setReply({seat:n%bots.length+1,text:['Take your time!','Hmm, tricky!','No rush!'][n%3],mood:'think',side:sideOf(n%bots.length+1)})},16000),b=window.setTimeout(()=>setReply(null),19000);return()=>{window.clearTimeout(a);window.clearTimeout(b)}},[yours,bots,sideOf])
 return <div className={'table-3d'+(up?' is-ready':'')} onPointerMove={onTap&&point} onClick={onTap&&(e=>{if((e.target as Element).closest('button'))return;const h=at(e);if(h)onTap(h)})}>
  {intro&&<TableIntro bots={bots} leaving={out}/>}
  <canvas ref={canvas} aria-hidden="true"/>
  {word?.cut!==undefined&&<CutIn key={word.n} word={word.text} bot={word.cut?bots[word.cut-1]:0}/>}
  {word&&word.cut===undefined&&<strong key={word.n} className={'table-word is-'+word.tone+(word.to?' is-flying':'')} style={{'--tx':(word.to?.x??0)+'px','--ty':(word.to?.y??0)+'px',...(word.color===undefined?{}:{color:'#'+word.color.toString(16).padStart(6,'0')})} as CSSProperties} aria-hidden="true">{word.to&&<i/>}<span>{word.text}</span></strong>}
  {!up&&<p className="table-setting" role="status">Setting the table…</p>}
  <ul className="table-labels" aria-label="Other players" ref={list}>{bots.map((_,k)=><li key={k}>{label(k+1)}{reply?.seat===k+1&&<FriendSays key={reply.text} r={reply} bot={bots[k]} face={game==='tiles'}/>}</li>)}</ul>
  {up&&<TableFaces bots={bots} sound={sound} onHop={i=>scene.current?.tickle(i)} onReply={r=>{for(const j of talk.current.jobs)window.clearTimeout(j);setReply(r&&{...r,side:sideOf(r.seat)})}}/>}
 </div>
}
