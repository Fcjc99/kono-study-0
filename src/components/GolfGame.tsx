import {useEffect,useImperativeHandle,useMemo,useRef,useState,type Ref} from 'react'
import './card-games.css'
import {golfName,golfPlaces,golfScore,lift,newGolf,nextHole,robotGolf,swapIn,turnUp,type Golf,type GolfCard} from '../store/cardGolf'
import type {GameHandle} from './GameScreen'
import {seatName,type RobotMood} from '../store/cardRobots'
import {RobotSeat,RobotTag} from './CardRobots'
import PlayCard from './PlayCard'
import Table3D,{type TableHandle,type Tap} from './Table3D'
import {golfCue} from '../store/tableCues'
import {tableSound} from '../tableSounds'
import {useFollow,useHowTo,useSpeed,useTableCues,useThrow} from './tableFeel'
import HowTo from './HowTo'
import PlayStrip,{YourTurn} from './PlayStrip'
import type {Placed} from './world3d/cardTable'

const art=(c:GolfCard)=>({card:{hue:c.hue,face:c.face}})
/** Mini Golf, a mode of KONO Last Card (rules in store/cardGolf). */
export default function GolfGame({ref,sound,onEnd}:{ref:Ref<GameHandle>;sound:boolean;onEnd:(r:{score:number;place:number;finished:boolean;table:{name:string;total:number}[]})=>void}){
 const [g,setG]=useState<Golf>(()=>newGolf(5,3,Math.random)),[flat,setFlat]=useState(false),[putting,setPutting]=useState(false)
 const table=useRef<TableHandle>(null);useTableCues(g,golfCue,sound,table,'cards',12)
 const speed=useSpeed(),how=useHowTo('golf')
 const now=useRef(g),ended=useRef(false),end=useRef(onEnd)
 useEffect(()=>{now.current=g;end.current=onEnd},[g,onEnd])
 const finish=(finished:boolean)=>{if(ended.current)return;ended.current=true;const s=now.current,order=golfPlaces(s);end.current({score:s.totals[0],place:order.indexOf(0)+1,finished,table:order.map(i=>({name:seatName(i),total:s.totals[i]}))})}
 useImperativeHandle(ref,()=>({end:()=>finish(false)}),[])
 const mine=g.turn===0&&!g.done,open=g.stack[g.stack.length-1] as GolfCard|undefined
 useEffect(()=>{
  if(ended.current)return
  if(g.done==='game'){const t=window.setTimeout(()=>finish(true),4700);return()=>window.clearTimeout(t)}
  if(g.done||g.turn===0||how.open)return
  const t=window.setTimeout(()=>setG(s=>s.turn===0||s.done?s:robotGolf(s,Math.random)),(g.held?1500:1700)*speed.pace)
  return()=>window.clearTimeout(t)
 },[g,speed.pace,how.open])
 const act=(at:number)=>{if(!mine||!g.held)return;setG(putting?turnUp(g,at):swapIn(g,at));setPutting(false)}
 // The card in hand can be dropped on the one it replaces; the piles on the table can be tapped.
 const toss=useThrow({sound,target:'.golf-grid button',can:()=>mine&&!!g.held&&!putting,drop:(_,at)=>{const i=Number((at as HTMLElement|null)?.dataset.at??-1);if(!g.grids[0][i])return false;act(i);return true}})
 const mayLift=mine&&!g.held,tapped=(t:Tap)=>{if(typeof t==='object'&&'robot' in t){table.current?.tickle(t.robot);tableSound('hello',sound,{seat:t.robot})}else if(mayLift&&(t==='pile'||open))setG(lift(g,t==='stack',Math.random));else tableSound('nope',sound,{seat:0})}
 const low=Math.min(...(g.done==='game'?g.totals:g.got)),mood=(i:number):RobotMood=>g.done?((g.done==='game'?g.totals:g.got)[i]===low?'happy':'idle'):g.turn===i?'think':'idle'
 const note=(i:number)=>g.done?'+'+g.got[i]:null,moods=[1,2,3,4].map(mood).join()
 const {light,plays}=useFollow<Golf,GolfCard|string>(g,g.done?-1:g.turn,(old,x)=>x.n===old.n||x.hole!==old.hole?null:x.held&&!old.held?{who:old.turn,ms:0,what:old.turn===0||x.held.open?x.held.card:'Draws'}:{who:old.turn,ms:1100*speed.pace,what:x.stack[x.stack.length-1]})
 const view=useMemo(()=>{
  const stack=g.stack.slice(-5),cards:Placed[]=[...stack.map((c,i)=>({id:c.id,art:art(c),at:'stack' as const,seat:0,i,n:stack.length})),...g.grids.flatMap((grid,seat)=>grid.flatMap((p,i)=>p?[{id:p.card.id,art:art(p.card),at:'grid' as const,seat,i,n:6,over:!p.up}]:[]))]
  if(g.held)cards.push({id:g.held.card.id,art:art(g.held.card),at:'held',seat:g.turn,i:0,n:1,over:g.turn!==0&&!g.held.open})
  return {active:light,moods:moods.split(',') as RobotMood[],dir:g.dir,pile:g.pile.length,cards,invite:mayLift?'both' as const:undefined}
 },[g,moods,mayLift,light])
 const can=(at:number)=>{const p=g.grids[0][at];return mine&&!!g.held&&!!p&&(!putting||!p.up)}
 return <div className={'break-game card-table is-last is-golf'+(flat?'':' is-deep')} data-turn={g.turn} data-mode="golf" data-held={g.held?'':undefined}>
  <PlayStrip plays={plays} show={x=>typeof x==='string'?<b className="strip-word">{x}</b>:<PlayCard c={x}/>} fast={speed.fast} onSpeed={speed.flip} onHelp={how.show}/>
  {how.open&&<HowTo game="golf" title="How to play Mini Golf" onClose={how.close}/>}
  <YourTurn on={!how.open&&light===0&&mine&&!g.held}/>
  {!flat?<Table3D ref={table} sound={sound} onTap={tapped} prop="golf" game="last" view={view} onFail={()=>setFlat(true)} label={i=><RobotTag i={i} active={light===i} note={note(i)}><b aria-label={g.totals[i]+' points'}>{g.totals[i]}</b></RobotTag>}/>
  :<ul className="robot-row" aria-label="Other players">{[1,2,3,4].map(i=><RobotSeat key={i} i={i} mood={mood(i)} active={g.turn===i&&!g.done} note={note(i)}><span className="robot-score">{g.totals[i]}</span><span className="robot-grid">{g.grids[i].map((p,k)=><i key={k} className={!p?'is-gone':p.up?'is-'+(p.card.hue??'rainbow'):''}>{p?.up?typeof p.card.face==='number'?p.card.face:'★':''}</i>)}</span></RobotSeat>)}</ul>}
  <p className="table-line" role="status"><span>{g.told}</span> {mine&&<b>{!g.held?'Your turn! Take a new card or the open one.':putting?'Tap one of your face-down cards to turn it over.':'Tap one of yours to swap it out.'}</b>}</p>
  <section className={'my-seat'+(mine?' is-up':'')} aria-label="Your cards">
   <header><b>Hole {g.hole} of {g.holes}</b><span className="my-total">{g.totals[0]}<small> so far</small></span><span className="my-round" aria-label={'Showing: '+golfScore(g.grids[0])}>{g.done?'+'+g.got[0]:golfScore(g.grids[0])}</span></header>
   <div className="golf-play" {...toss}>
    <div className="golf-grid" role="group" aria-label="Your six cards">{g.grids[0].map((p,i)=>p?<button type="button" key={p.card.id+(p.up?'u':'')} data-at={i} className={(p.up?'is-open':'is-down')+(can(i)?' is-ok':'')} disabled={!can(i)} aria-label={'Row '+(i<3?1:2)+', column '+(i%3+1)+': '+(p.up?golfName(p.card):'face down')} onClick={()=>act(i)}>{p.up?<PlayCard c={p.card}/>:<span className="card-back" aria-hidden="true"><svg viewBox="0 0 40 30"><ellipse cx="20" cy="15" rx="17" ry="12.500" fill="#fffaf0" stroke="#4a2f27" strokeWidth="2.400"/><ellipse cx="20" cy="15" rx="11.500" ry="9" fill="#f6d59a"/><path d="M15.500 13.500v1M24.500 13.500v1M17.500 17.500q2.500 2 5 0" fill="none" stroke="#4a2f27" strokeWidth="2.200" strokeLinecap="round"/></svg></span>}</button>:<span key={'gone'+i} className="golf-gone" role="img" aria-label="Cleared">✓</span>)}</div>
    <div className="golf-side">{g.done==='hole'?<div className="table-buttons"><button type="button" className="is-go" onClick={()=>setG(nextHole(g,Math.random))}>Next hole</button></div>
     :g.held&&mine?<><span key={g.held.card.id} className="golf-held" data-throw={putting?undefined:g.held.card.id}><PlayCard c={g.held.card} named/></span>{!g.held.open&&g.grids[0].some(p=>p&&!p.up)&&<div className="table-buttons"><button type="button" className="is-calm" aria-pressed={putting} onClick={()=>setPutting(!putting)}>{putting?'Swap it in':'Put it back'}</button></div>}</>
     :<><div className="table-buttons"><button type="button" className="is-go" disabled={!mine} onClick={()=>setG(lift(g,false,Math.random))}>New card</button></div><div className="table-buttons"><button type="button" className="is-calm" disabled={!mine||!open} onClick={()=>setG(lift(g,true,Math.random))}>{open?'Take '+golfName(open):'Nothing to take'}</button></div></>}</div>
   </div>
   <p className="table-tip">Low is good. Rainbows and zeros count 0, Naps and U-turns 8.</p>
  </section>
 </div>
}
