import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react'
import type {CareGameId} from '../store/konoPet'
import './kono-care-games.css'

/** The care games in KONO's corner: short, gentle games that each fill one of KONO's meters. Fruit catch
 * (KONO gets fuller), Pair up (happier) and Lullaby (play KONO's song back to tuck it in). `onDone` gets the
 * score; closing early just leaves. */
export default function KonoCareGame({game,onDone,onClose}:{game:CareGameId;onDone:(score:number)=>void;onClose:()=>void}){
 return <div className={'care-game is-'+game} role="group" aria-label={game==='fruit'?'Fruit catch':game==='memory'?'Pair up':'Lullaby'}>
  {game==='fruit'?<FruitCatch onDone={onDone}/>:game==='memory'?<PairUp onDone={onDone}/>:<Lullaby onDone={onDone}/>}
  <button type="button" className="care-game-close" onClick={onClose}>Done</button>
 </div>
}

const FRUIT=['🍎','🍓','🍑','🍌','🍇','🍊']
type Drop={id:number;x:number;y:number;fruit:string;speed:number}
const SECONDS=20
/** Catch the fruit: KONO moves along the bottom (drag, or ← →); fruit falls from the top. */
function FruitCatch({onDone}:{onDone:(n:number)=>void}){
 const [x,setX]=useState(50),[drops,setDrops]=useState<Drop[]>([]),[score,setScore]=useState(0),[left,setLeft]=useState(SECONDS),[over,setOver]=useState(false)
 const xRef=useRef(50),scoreRef=useRef(0),box=useRef<HTMLDivElement>(null),seq=useRef(0),done=useRef(false)
 useEffect(()=>{xRef.current=x},[x])
 useEffect(()=>{
  let raf=0,last=performance.now(),spawn=0
  const start=last
  const tick=(t:number)=>{
   const dt=Math.min(.05,(t-last)/1000);last=t;spawn-=dt
   const elapsed=(t-start)/1000
   if(elapsed>=SECONDS){if(!done.current){done.current=true;setOver(true);setLeft(0);onDone(scoreRef.current)}return}
   setLeft(Math.ceil(SECONDS-elapsed))
   setDrops(ds=>{
    let next=ds.map(d=>({...d,y:d.y+d.speed*dt}))
    if(spawn<=0){spawn=.55+Math.random()*.35;next.push({id:++seq.current,x:8+Math.random()*84,y:-6,fruit:FRUIT[seq.current%FRUIT.length],speed:38+Math.random()*18+elapsed*1.2})}
    const caught=next.filter(d=>d.y>=82&&d.y<=94&&Math.abs(d.x-xRef.current)<11)
    if(caught.length){scoreRef.current+=caught.length;setScore(scoreRef.current)}
    next=next.filter(d=>!caught.includes(d)&&d.y<104)
    return next
   })
   raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
  return ()=>cancelAnimationFrame(raf)
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[])
 const move=(e:PointerEvent)=>{const r=box.current?.getBoundingClientRect();if(r)setX(Math.max(6,Math.min(94,(e.clientX-r.left)/r.width*100)))}
 const key=(e:KeyboardEvent)=>{if(e.key==='ArrowLeft'){e.preventDefault();setX(v=>Math.max(6,v-8))}if(e.key==='ArrowRight'){e.preventDefault();setX(v=>Math.min(94,v+8))}}
 return <>
  <div className="care-game-hud"><span>🍎 <b>{score}</b> caught</span><span>⏱ {left}s</span></div>
  <div ref={box} className="fruit-field" tabIndex={0} aria-label="Move KONO with the arrow keys or your finger" onPointerMove={move} onPointerDown={move} onKeyDown={key}>
   {drops.map(d=><span key={d.id} className="fruit-drop" style={{left:d.x+'%',top:d.y+'%'}} aria-hidden="true">{d.fruit}</span>)}
   <img className="fruit-kono" src="/garden/kono/happy.webp" alt="" style={{left:x+'%'}} draggable={false}/>
   {over&&<p className="care-game-over" role="status">🍎 KONO caught {score} fruit! Yum!</p>}
  </div>
 </>
}

const FACES=['🍙','🍡','🍓','🍪','🍑','🥟']
const shuffle=<T,>(xs:T[])=>{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
/** Pair up: twelve cards, six pairs of KONO's snacks. Fewer turns, a better score. */
function PairUp({onDone}:{onDone:(n:number)=>void}){
 const [cards]=useState(()=>shuffle([...FACES,...FACES]).map((face,i)=>({i,face})))
 const [open,setOpen]=useState<number[]>([]),[matched,setMatched]=useState<Set<number>>(new Set()),[turns,setTurns]=useState(0)
 const won=matched.size===cards.length,sent=useRef(false)
 useEffect(()=>{if(won&&!sent.current){sent.current=true;onDone(Math.max(1,20-Math.max(0,turns-6)*2))}},[won,turns,onDone])
 const flip=(i:number)=>{
  if(open.length===2||open.includes(i)||matched.has(i))return
  const next=[...open,i];setOpen(next)
  if(next.length===2){setTurns(t=>t+1);const [a,b]=next
   if(cards[a].face===cards[b].face){setMatched(m=>new Set([...m,a,b]));setOpen([])}
   else window.setTimeout(()=>setOpen([]),700)}
 }
 return <>
  <div className="care-game-hud"><span>🃏 {matched.size/2} of {FACES.length} pairs</span><span>{turns} turn{turns===1?'':'s'}</span></div>
  <div className="pair-grid">{cards.map(c=>{const shown=open.includes(c.i)||matched.has(c.i);return <button type="button" key={c.i} className={'pair-card'+(shown?' is-up':'')+(matched.has(c.i)?' is-matched':'')} aria-label={shown?c.face:'Card '+(c.i+1)} data-face={c.face} onClick={()=>flip(c.i)}><span aria-hidden="true">{shown?c.face:'✦'}</span></button>})}</div>
  {won&&<p className="care-game-over" role="status">🎉 All pairs in {turns} turns! KONO is beaming.</p>}
 </>
}

const BELLS=[{note:'Do',color:'#e0708a'},{note:'Mi',color:'#e0a03a'},{note:'So',color:'#5a8fc8'}]
const SONG_LENGTH=4
/** Lullaby: KONO's song lights up the bells one by one; play it back. A wrong bell just plays the song again. */
function Lullaby({onDone}:{onDone:(n:number)=>void}){
 const [song]=useState(()=>Array.from({length:SONG_LENGTH},()=>Math.floor(Math.random()*BELLS.length)))
 const [lit,setLit]=useState<number|null>(null),[showing,setShowing]=useState(true),[step,setStep]=useState(0),[won,setWon]=useState(false),[tries,setTries]=useState(0)
 useEffect(()=>{
  if(!showing)return
  const timers:number[]=[]
  song.forEach((b,i)=>{timers.push(window.setTimeout(()=>setLit(b),400+i*650),window.setTimeout(()=>setLit(null),400+i*650+420))})
  timers.push(window.setTimeout(()=>{setShowing(false);setStep(0)},400+song.length*650))
  return ()=>timers.forEach(t=>window.clearTimeout(t))
 },[showing,song,tries])
 const ring=(b:number)=>{
  if(showing||won)return
  setLit(b);window.setTimeout(()=>setLit(null),220)
  if(song[step]!==b){setTries(t=>t+1);setShowing(true);return}
  if(step+1===song.length){setWon(true);onDone(Math.max(1,SONG_LENGTH-tries))}else setStep(step+1)
 }
 return <>
  <div className="care-game-hud"><span>🎵 {won?'Song played!':showing?'Listen…':'Your turn: '+step+' of '+song.length}</span></div>
  <div className="lullaby-bells" data-song={song.join(',')}>{BELLS.map((b,i)=><button type="button" key={b.note} className={'lullaby-bell'+(lit===i?' is-lit':'')} style={{'--bell':b.color} as React.CSSProperties} disabled={showing||won} aria-label={'Bell '+(i+1)+': '+b.note} onClick={()=>ring(i)}><span aria-hidden="true">🔔</span><b>{b.note}</b></button>)}</div>
  {won&&<p className="care-game-over" role="status">🌙 KONO yawns… that was beautiful.</p>}
 </>
}
