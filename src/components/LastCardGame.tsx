import {useEffect,useImperativeHandle,useMemo,useRef,useState,type CSSProperties,type Ref} from 'react'
import './card-games.css'
import {call,canCall,draw,HUES,keep,newLast,nextUp,play,playable,points,robotPlay,top,type Card,type Hue,type Last} from '../store/lastCard'
import {gameSound} from '../konoSounds'
import type {GameHandle} from './GameScreen'
import {vibrate} from '../game/haptics'
import {HUE_SIGN,seatName,type RobotMood} from '../store/cardRobots'
import {RobotSeat,RobotTag} from './CardRobots'
import Table3D from './Table3D'
import type {Placed} from './world3d/cardTable'

const HUE_NAME:Record<Hue,string>={coral:'Coral',sun:'Sun',leaf:'Leaf',wave:'Wave'}
const faceName=(f:Card['face'])=>typeof f==='number'?String(f):f==='nap'?'Nap':f==='turn'?'U-turn':f==='two'?'+2':f==='rainbow'?'Rainbow':'Rainbow +4'
const cardName=(c:Card)=>(c.hue?HUE_NAME[c.hue]+' ':'')+faceName(c.face)
const Sign=({hue}:{hue:Hue})=><svg className="hue-sign" viewBox="0 0 24 24" aria-hidden="true"><path d={HUE_SIGN[hue]}/></svg>
/** A card's face: its sign in the corners, and in the middle a number or what it does. */
function Face({c,as}:{c:Card;as?:Hue}){
 const f=c.face
 return <span className={'play-card is-'+(c.hue??'rainbow')+(typeof f==='number'?'':' is-special')} data-as={as}>
  <i className="corner">{c.hue?<Sign hue={c.hue}/>:null}<small>{typeof f==='number'?f:f==='two'?'+2':f==='four'?'+4':''}</small></i>
  <b>{typeof f==='number'?f:f==='two'?'+2':f==='four'?'+4':f==='nap'?<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M26 6A15 15 0 1 0 34 28 13 13 0 0 1 26 6z"/></svg>:f==='turn'?<svg viewBox="0 0 40 40" aria-hidden="true"><path className="line" d="M9 17A12 12 0 0 1 31 15M31 7v9h-9M31 23A12 12 0 0 1 9 25M9 33v-9h9"/></svg>:<svg viewBox="0 0 40 40" aria-hidden="true"><path className="line r1" d="M5 29a15 15 0 0 1 30 0"/><path className="line r2" d="M10 29a10 10 0 0 1 20 0"/><path className="line r3" d="M15 29a5 5 0 0 1 10 0"/></svg>}</b>
 </span>
}

/** KONO Last Card (rules in store/lastCard): match color or sign and be first with none left, against four easy robots. */
export default function LastCardGame({ref,sound,onEnd}:{ref:Ref<GameHandle>;sound:boolean;onEnd:(r:{won:boolean;score:number;winner:string|null;left:number})=>void}){
 const [g,setG]=useState<Last>(()=>newLast(5,Math.random)),[wild,setWild]=useState<Card|null>(null),[no,setNo]=useState<number|null>(null)
 const [flat,setFlat]=useState(false)
 const now=useRef(g),ended=useRef(false),end=useRef(onEnd)
 useEffect(()=>{now.current=g;end.current=onEnd},[g,onEnd])
 const finish=()=>{
  if(ended.current)return;ended.current=true
  const s=now.current,w=s.winner
  end.current({won:w===0,score:w===0?points(s,0):0,winner:w===null?null:seatName(w),left:s.hands[0].length})
 }
 useImperativeHandle(ref,()=>({end:finish}),[])
 const mine=g.turn===0&&g.winner===null,can=mine?playable(g):[]
 useEffect(()=>{
  if(ended.current)return
  if(g.winner!==null){const t=window.setTimeout(finish,1900);return()=>window.clearTimeout(t)}
  if(g.turn===0)return
  const t=window.setTimeout(()=>setG(s=>s.turn===0||s.winner!==null?s:robotPlay(s,Math.random)),g.drawn?700:1150)
  return()=>window.clearTimeout(t)
 },[g])
 useEffect(()=>{
  const h=g.last;if(!h.n)return
  gameSound(h.what==='forgot'||(h.to===0&&h.count)?'nope':h.what==='out'?'big':'place',sound)
  if(h.to===0||(h.who===0&&h.what==='forgot'))vibrate(25)
 },[g.last]) // eslint-disable-line react-hooks/exhaustive-deps -- once each
 useEffect(()=>{if(no===null)return;const t=window.setTimeout(()=>setNo(null),420);return()=>window.clearTimeout(t)},[no])
 const put=(c:Card)=>{
  if(!mine)return
  if(!can.some(x=>x.id===c.id)){setNo(c.id);gameSound('nope',sound);return}
  if(!c.hue){setWild(c);return}
  setG(play(g,c.id,c.hue,Math.random))
 }
 const h=g.last,you=h.who===0,name=seatName(h.who),to=h.to===undefined?'':h.to===0?'you':seatName(h.to)
 const said=h.what==='deal'?'Match the '+HUE_NAME[g.hue]+' or the '+faceName(top(g).face)+'.'
  :h.what==='out'?(you?'You played your last card!':name+' played its last card!')
  :h.what==='forgot'?(you?'You didn’t call “Last card!”, so you pick up two.':name+' forgot to call and picks up two.')
  :h.what==='draw'?(you?'You picked up a card.':name+' picked up a card.')
  :h.what==='pass'?(you?'You kept it.':name+' kept it.')
  :(you?'You':name)+' played '+(h.card?cardName(h.card):'a card')+(h.card&&!h.card.hue?' and chose '+HUE_NAME[g.hue]:'')+'.'+(h.count?' '+(h.to===0?'You pick':to+' picks')+' up '+h.count+'.':h.card?.face==='nap'?' '+(h.to===0?'You nap':to+' naps')+' this turn.':h.card?.face==='turn'?' Play goes the other way.':'')
 const mood=(i:number):RobotMood=>g.winner!==null?(g.winner===i?'happy':'sad'):h.to===i&&h.card?.face==='nap'?'asleep':h.to===i&&h.count?'sad':g.turn===i?'think':'idle'
 const hand=[...g.hands[0]].sort((a,b)=>(a.hue?HUES.indexOf(a.hue):9)-(b.hue?HUES.indexOf(b.hue):9)||String(a.face).localeCompare(String(b.face)))
 const note=(i:number)=>{const n=g.hands[i].length;return n===1&&g.called[i]?'Last card!':h.to===i&&h.count?'+'+h.count:h.to===i&&h.card?.face==='nap'?'Zzz':null}
 // Where every card is on the 3D table.
 const moods=[1,2,3,4].map(mood).join()
 const view=useMemo(()=>{
  const pile=g.stack.slice(-7),cards:Placed[]=[...pile.map((card,i)=>({id:card.id,art:{card},at:'stack' as const,seat:0,i,n:pile.length})),...g.hands.flatMap((hand,seat)=>hand.map((card,i)=>({id:card.id,art:{card},at:seat?'hand' as const:'mine' as const,seat,i,n:hand.length})))]
  return {active:g.winner===null?g.turn:-1,moods:moods.split(',') as RobotMood[],dir:g.dir,pile:g.pile.length,cards}
 },[g,moods])
 const pick=<button type="button" className={'draw-pile'+(mine&&!can.length?' is-asking':'')} disabled={!mine||!!g.drawn} aria-label={'Pick up a card, '+g.pile.length+' left'} onClick={()=>setG(draw(g,Math.random))}><i/><i/><b/></button>
 return <div className="break-game card-table is-last" data-turn={g.turn} data-hue={g.hue}>
  {!flat?<div className="table-wrap"><Table3D game="last" view={view} onFail={()=>setFlat(true)} label={i=>{const n=g.hands[i].length;return <RobotTag i={i} active={g.turn===i&&g.winner===null} note={note(i)}><b aria-label={n+(n===1?' card':' cards')}>{n}</b></RobotTag>}}/>
   <span className={'hue-now is-'+g.hue}><Sign hue={g.hue}/>{HUE_NAME[g.hue]}</span></div>
  :<><ul className="robot-row" aria-label="Robots">{[1,2,3,4].map(i=>{const n=g.hands[i].length;return <RobotSeat key={i} i={i} mood={mood(i)} active={g.turn===i&&g.winner===null} note={note(i)}>
   <span className="robot-hand" role="img" aria-label={n+(n===1?' card':' cards')}>{Array.from({length:Math.min(n,7)},(_,k)=><i key={k} style={{'--k':k-(Math.min(n,7)-1)/2} as CSSProperties}/>)}<b>{n}</b></span>
  </RobotSeat>})}</ul>
  <div className={'table-middle'+(g.dir===1?'':' is-back')}>
   <svg className="table-ring" viewBox="0 0 380 128" aria-hidden="true"><path d="M36 58C40 22 90 10 128 8M252 8C300 10 340 24 344 58M344 72C340 104 300 118 252 120M128 120C90 118 40 104 36 72"/><path className="tip" d="M241 1l12 7-10 10M139 127l-12-7 10-10"/></svg>
   {pick}
   <span className="played" role="img" aria-label={'On the pile: '+cardName(top(g))+(top(g).hue?'':', now '+HUE_NAME[g.hue])}>{g.stack.slice(-4).map((c,i,l)=><span key={c.id} className={i===l.length-1&&h.n>0?'is-new':undefined} data-from={i===l.length-1?h.who:undefined} style={{'--r':(c.id*47)%30-15+'deg','--x':(c.id*31)%11-5+'px'} as CSSProperties}><Face c={c} as={i===l.length-1?g.hue:undefined}/></span>)}</span>
   <span className={'hue-now is-'+g.hue}><Sign hue={g.hue}/>{HUE_NAME[g.hue]}</span>
  </div></>}
  <p className="table-line" role="status">{said}{mine&&!wild?(g.drawn?' It fits! Play it or keep it?':can.length?' Your turn.':' Nothing fits, so pick up a card.'):''}{!mine&&g.winner===null&&nextUp(g)===0?' You’re next.':''}</p>
  <section className={'my-seat'+(mine?' is-up':'')} aria-label="Your cards">
   {wild?<div className="hue-pick" role="group" aria-label="Pick a color">{HUES.map(x=><button type="button" key={x} className={'is-'+x} onClick={()=>{setG(play(g,wild.id,x,Math.random));setWild(null)}}><Sign hue={x}/>{HUE_NAME[x]}</button>)}<button type="button" className="is-back" onClick={()=>setWild(null)}>Back</button></div>
   :<div className="table-buttons">{g.drawn&&mine?<><button type="button" className="is-go" onClick={()=>put(g.drawn!)}>Play it</button><button type="button" className="is-calm" onClick={()=>setG(keep(g,Math.random))}>Keep it</button></>
    :canCall(g,0)?<button type="button" className="is-go is-shout" onClick={()=>{gameSound('score',sound);setG(call(g,0))}}>Last card!</button>
    
    :<><span className="hand-count">{g.called[0]&&g.hands[0].length<=2?'You called it: last card!':g.hands[0].length+(g.hands[0].length===1?' card':' cards')+(mine?'':' · '+seatName(g.turn)+' is thinking')}</span>{!flat&&<button type="button" className={'is-calm'+(mine&&!can.length?' is-shout':'')} disabled={!mine||!!g.drawn} aria-label={'Pick up a card, '+g.pile.length+' left'} onClick={()=>setG(draw(g,Math.random))}>Pick up</button>}</>}</div>}
   <div className="my-hand" style={{'--n':hand.length} as CSSProperties}>{hand.map((c,i)=>{const ok=can.some(x=>x.id===c.id);return <button type="button" key={c.id} className={(ok?'is-ok':mine?'is-no':'')+(no===c.id?' is-shaking':'')+(g.drawn?.id===c.id?' is-drawn':'')+(wild?.id===c.id?' is-held':'')} style={{'--i':i-(hand.length-1)/2} as CSSProperties} aria-label={cardName(c)+(mine&&!ok?', doesn’t fit':'')} onClick={()=>put(c)}><Face c={c}/></button>})}</div>
  </section>
 </div>
}
