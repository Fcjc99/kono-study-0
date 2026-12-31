import {useEffect,useImperativeHandle,useMemo,useRef,useState,type CSSProperties,type Ref} from 'react'
import './card-games.css'
import {answer,call,canCall,cardName,draw,hueName,HUES,jumpers,keep,name,needs,newLast,nextUp,others,partner,play,playable,points,robotPlay,top,type Card,type Choice,type Last,type Mode} from '../store/lastCard'
import {gameSound} from '../konoSounds'
import type {GameHandle} from './GameScreen'
import {vibrate} from '../game/haptics'
import type {RobotMood} from '../store/cardRobots'
import {RobotSeat,RobotTag} from './CardRobots'
import PlayCard,{Sign} from './PlayCard'
import Table3D from './Table3D'
import type {Art} from './world3d/cardFaces'
import type {Placed} from './world3d/cardTable'

/** A card's painting for the 3D table: its day side in front, and its night side behind if it has one. */
const art=(c:Card):Art=>c.other?c.dark?{card:c.other,night:{hue:c.hue,face:c.face}}:{card:{hue:c.hue,face:c.face},night:c.other}:{card:c}
export type LastResult={won:boolean;score:number;winner:string|null;left:number}

/** KONO Last Card (rules in store/lastCard), in any of its modes but golf, against easy robots. */
export default function LastCardGame({ref,mode,sound,onEnd}:{ref:Ref<GameHandle>;mode:Mode;sound:boolean;onEnd:(r:LastResult)=>void}){
 const [g,setG]=useState<Last>(()=>newLast(mode,Math.random)),[no,setNo]=useState<number|null>(null),[flat,setFlat]=useState(false)
 // The card about to go down, and what's been chosen for it so far.
 const [held,setHeld]=useState<{card:Card;pick:Choice}|null>(null)
 const now=useRef(g),ended=useRef(false),end=useRef(onEnd)
 useEffect(()=>{now.current=g;end.current=onEnd},[g,onEnd])
 const finish=()=>{
  if(ended.current)return;ended.current=true
  const s=now.current,w=s.winner,won=w===0||w!==null&&w===partner(s,0)
  end.current({won,score:won?points(s,0):0,winner:w===null?null:s.mode==='team'?'The other team':name(s,w),left:s.hands[0].length})
 }
 useImperativeHandle(ref,()=>({end:finish}),[])
 const seats=g.mode==='team'?[1,2,3]:[1,2,3,4],bots=useMemo(()=>g.bots.slice(1),[g.bots])
 const mine=g.turn===0&&g.winner===null&&!g.ask,can=mine?playable(g):[],twins=jumpers(g,0)
 useEffect(()=>{
  if(ended.current)return
  if(g.winner!==null){const t=window.setTimeout(finish,2100);return()=>window.clearTimeout(t)}
  if(g.turn===0||g.ask)return
  // Long enough to read what just happened.
  const t=window.setTimeout(()=>{setHeld(null);setG(s=>s.turn===0||s.winner!==null||s.ask?s:robotPlay(s,Math.random))},g.drawn?650:Math.min(2300,800+g.told.length*9))
  return()=>window.clearTimeout(t)
 },[g])
 useEffect(()=>{
  const h=g.last;if(!h.n)return
  gameSound(h.what==='forgot'||h.to===0&&h.count?'nope':h.what==='out'||h.card?.face==='flip'?'big':'place',sound)
  if(h.to===0||h.who===0&&h.what==='forgot')vibrate(25)
 },[g.last]) // eslint-disable-line react-hooks/exhaustive-deps -- once each
 useEffect(()=>{if(no===null)return;const t=window.setTimeout(()=>setNo(null),420);return()=>window.clearTimeout(t)},[no])
 /** Puts the card down, or waits for what's still to choose. */
 const go=(card:Card,pick:Choice)=>{
  const n=needs(g,card);if((n.to||n.pair)&&pick.to===undefined||n.pair&&pick.to2===undefined||n.hue&&!pick.hue){setHeld({card,pick});return}
  setHeld(null);setG(play(g,card.id,pick,Math.random,0))
 }
 const put=(c:Card)=>{
  if(g.ask?.kind==='give'){setG(answer(g,{give:c.id},Math.random));return}
  if(!can.some(x=>x.id===c.id)&&!twins.some(x=>x.id===c.id)){if(mine){setNo(c.id);gameSound('nope',sound)}return}
  go(c,{})
 }
 const want=held?needs(g,held.card):null,choosing=want&&(want.to||want.pair)&&(held!.pick.to===undefined||want.pair&&held!.pick.to2===undefined),pointing=g.ask?.kind==='point'
 const pickable=pointing?others(g,0):choosing?(want!.pair?others(g,-1):others(g,0)).filter(i=>i!==held!.pick.to):[]
 const choose=(i:number)=>{if(pointing){setG(answer(g,{to:i},Math.random));return}if(held)go(held.card,held.pick.to===undefined?{...held.pick,to:i}:{...held.pick,to2:i})}
 const naming=g.ask?.kind==='roulette'||held&&!choosing&&want?.hue
 const h=g.last
 const mood=(i:number):RobotMood=>g.gone[i]?'asleep':g.winner!==null?(g.winner===i||g.winner===partner(g,i)?'happy':'sad'):h.to===i&&h.card?.face==='nap'?'asleep':h.to===i&&h.count?'sad':g.turn===i?'think':'idle'
 const note=(i:number)=>g.gone[i]?(g.mode==='team'?'Finished!':'Out!'):g.hands[i].length===1&&g.called[i]?'Last card!':h.to===i&&h.count?'+'+h.count:h.to===i&&h.card?.face==='nap'?'Zzz':null
 const badge=(i:number)=>g.mode==='team'?(i===2?'💛':'🔷'):g.link?.includes(i)?'🔗':undefined
 // Where every card is on the 3D table.
 const moods=[1,2,3,4].filter(i=>i<g.hands.length).map(mood).join()
 const view=useMemo(()=>{
  const pile=(g.heap??g.stack).slice(-7),cards:Placed[]=[...pile.map((card,i)=>({id:card.id,art:art(card),at:'stack' as const,seat:0,i,n:pile.length,over:card.dark})),...g.hands.flatMap((hand,seat)=>hand.map((card,i)=>({id:card.id,art:art(card),at:seat?'hand' as const:'mine' as const,seat,i,n:hand.length,over:card.dark})))]
  return {active:g.winner===null?g.ask?0:g.turn:-1,moods:moods.split(',') as RobotMood[],dir:g.dir,pile:g.pile.length,cards,dark:g.dark}
 },[g,moods])
 const hand=[...g.hands[0]].sort((a,b)=>(a.hue?HUES.indexOf(a.hue):9)-(b.hue?HUES.indexOf(b.hue):9)||String(a.face).localeCompare(String(b.face)))
 // What picking up is called here.
 const pickWord=g.heap?'Take the heap ('+g.heap.length+')':g.owed?'Pick up '+g.owed.n:g.mode==='pop'?'Turn over a bubble':g.mode==='cannon'?'Press the cannon':'Pick up'
 const pickAria=g.heap||g.owed||g.mode==='pop'||g.mode==='cannon'?pickWord:'Pick up a card, '+g.pile.length+' left'
 const pickUp=()=>{setHeld(null);setG(draw(g,Math.random))},noPick=!mine||!!g.drawn,asking=mine&&!can.length
 const state=<ul className="table-status" aria-label="On the table">
  {g.owed&&<li>⛈️ +{g.owed.n} waiting</li>}
  {g.heap&&<li>📚 Heap: {g.heap.length}</li>}
  {g.link&&<li>🔗 {name(g,g.link[0])} + {name(g,g.link[1])}</li>}
  {g.mode==='pop'&&<li>🫧 {g.shown.length?g.shown.join(' + ')+(g.shown.length>1?' = '+g.shown.reduce<number>((n,x)=>n+Number(x),0):''):'No bubbles yet'}</li>}
  {g.dark&&<li>🌙 Night side</li>}
 </ul>
 const on=g.heap?g.heap[g.heap.length-1]:top(g),hue=g.heap?on.hue??g.hue:g.hue
 const color=g.mode==='wild'?null:<span className={'hue-now is-'+hue+(g.dark?' is-night':'')}><Sign hue={hue}/>{hueName(hue,g.dark)}</span>
 const prompt=choosing?(want!.pair?held!.pick.to===undefined?'Who do you tie together? Pick the first.':'And the second?':'Who? Tap a robot.'):naming?'Pick a color.':pointing||g.ask?'':mine?(g.drawn?'It fits! '+(g.mode==='storm'?'Play it.':'Play it or keep it?'):can.length?'Your turn.':g.owed?'You can’t add to it.':g.heap?'Nothing matches the heap.':'Nothing fits.'):twins.length?'You have the twin. Jump in!':g.winner===null&&nextUp(g)===0?'You’re next.':''
 return <div className={'break-game card-table is-last'+(g.dark?' is-dark-side':'')} data-turn={g.ask?0:g.turn} data-hue={hue} data-mode={mode} data-ask={g.ask?.kind}>
  {!flat?<div className="table-wrap"><Table3D game="last" bots={bots} view={view} onFail={()=>setFlat(true)} label={i=>{const n=g.hands[i].length;return <RobotTag bot={g.bots[i]} badge={badge(i)} active={g.turn===i&&g.winner===null&&!g.ask} note={note(i)} onPick={pickable.includes(i)?()=>choose(i):undefined} pickLabel={'Choose '+name(g,i)}><b aria-label={n+(n===1?' card':' cards')}>{n}</b></RobotTag>}}/>{state}{color}</div>
  :<><ul className="robot-row" aria-label="Robots">{seats.map(i=>{const n=g.hands[i].length;return <RobotSeat key={i} i={g.bots[i]} mood={mood(i)} active={g.turn===i&&g.winner===null} note={note(i)} onPick={pickable.includes(i)?()=>choose(i):undefined} pickLabel={'Choose '+name(g,i)}>
   <span className="robot-hand" role="img" aria-label={n+(n===1?' card':' cards')}>{Array.from({length:Math.min(n,7)},(_,k)=><i key={k} style={{'--k':k-(Math.min(n,7)-1)/2} as CSSProperties}/>)}<b>{n}</b></span>
  </RobotSeat>})}</ul>
  <div className={'table-middle'+(g.dir===1?'':' is-back')}>
   <svg className="table-ring" viewBox="0 0 380 128" aria-hidden="true"><path d="M36 58C40 22 90 10 128 8M252 8C300 10 340 24 344 58M344 72C340 104 300 118 252 120M128 120C90 118 40 104 36 72"/><path className="tip" d="M241 1l12 7-10 10M139 127l-12-7 10-10"/></svg>
   <span className={'draw-pile'+(asking?' is-asking':'')} aria-hidden="true"><i/><i/><b/></span>
   <span className="played" role="img" aria-label={'On the pile: '+cardName(on)}>{(g.heap??g.stack).slice(-4).map((c,i,l)=><span key={c.id} className={i===l.length-1&&h.n>0?'is-new':undefined} data-from={i===l.length-1?h.who:undefined} style={{'--r':(c.id*47)%30-15+'deg','--x':(c.id*31)%11-5+'px'} as CSSProperties}><PlayCard c={c} as={i===l.length-1&&g.mode!=='wild'?hue:undefined}/></span>)}</span>
   {color}{state}
  </div></>}
  <p className="table-line" role="status">{g.told} {prompt}</p>
  <section className={'my-seat'+(mine||g.ask||twins.length?' is-up':'')} aria-label="Your cards">
   {naming?<div className="hue-pick" role="group" aria-label="Pick a color">{HUES.map(x=><button type="button" key={x} className={'is-'+x+(g.dark?' is-night':'')} onClick={()=>g.ask?setG(answer(g,{hue:x},Math.random)):held&&go(held.card,{...held.pick,hue:x})}><Sign hue={x}/>{hueName(x,g.dark)}</button>)}{held&&<button type="button" className="is-back" onClick={()=>setHeld(null)}>Back</button>}</div>
   :<div className="table-buttons">{choosing?<>{pickable.includes(0)&&<button type="button" className="is-calm" onClick={()=>choose(0)}>Choose yourself</button>}<span className="hand-count">Tap a robot</span><button type="button" className="is-calm" onClick={()=>setHeld(null)}>Back</button></>
    :g.ask?<span className="hand-count">{g.ask.kind==='give'?'Tap the card you want to pass':'Tap the robot you point at'}</span>
    :g.drawn&&mine?<><button type="button" className="is-go" onClick={()=>put(g.drawn!)}>Play it</button>{g.mode!=='storm'&&<button type="button" className="is-calm" onClick={()=>setG(keep(g,Math.random))}>Keep it</button>}</>
    :<><span className="hand-count">{g.gone[0]?(g.mode==='team'?'You’re done! Go, '+name(g,2)+'!':'You’re out'):g.called[0]&&g.hands[0].length<=2?'You called it: last card!':g.hands[0].length+(g.hands[0].length===1?' card':' cards')}</span>
     {canCall(g,0)&&<button type="button" className="is-go is-shout" onClick={()=>{gameSound('score',sound);setG(call(g,0))}}>Last card!</button>}
     <button type="button" className={'is-calm'+(asking?' is-shout':'')} disabled={noPick} aria-label={pickAria} onClick={pickUp}>{pickWord}</button></>}</div>}
   <div className="my-hand" style={{'--n':hand.length} as CSSProperties}>{hand.map((c,i)=>{const give=g.ask?.kind==='give',ok=give||can.some(x=>x.id===c.id),twin=twins.some(x=>x.id===c.id);return <button type="button" key={c.id} className={(ok?'is-ok':mine?'is-no':'')+(twin?' is-ok is-twin':'')+(no===c.id?' is-shaking':'')+(g.drawn?.id===c.id?' is-drawn':'')+(held?.card.id===c.id?' is-held':'')} style={{'--i':i-(hand.length-1)/2} as CSSProperties} aria-label={cardName(c)+(twin?', jump in':mine&&!ok?', doesn’t fit':'')} onClick={()=>put(c)}><PlayCard c={c}/></button>})}</div>
  </section>
 </div>
}
