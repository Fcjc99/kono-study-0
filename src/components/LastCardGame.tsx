import {useEffect,useImperativeHandle,useMemo,useRef,useState,type CSSProperties,type Ref} from 'react'
import './card-games.css'
import {answer,call,canCall,canUse,cardName,cardPoints,faceName,draw,hueName,HUES,jumpers,keep,LAMPS,MODES,name,needs,newLast,nextUp,openBox,POWERS,others,partner,play,playable,points,robotPlay,top,spendPower,type Card,type Choice,type Last,type Mode,type PowerKind} from '../store/lastCard'
import type {GameHandle} from './GameScreen'
import type {RobotMood} from '../store/cardRobots'
import {RobotSeat,RobotTag} from './CardRobots'
import PowerTray,{BoxOpening} from './PowerTray'
import PlayCard,{Sign} from './PlayCard'
import Table3D,{type TableHandle,type Tap} from './Table3D'
import {lastCue,leaps,tintOf} from '../store/tableCues'
import {playBeats,tableSound} from '../tableSounds'
import {haptic} from '../game/haptics'
import {useFollow,useHowTo,useMakeRoom,useSpeed,useTableCues,useThrow} from './tableFeel'
import HowTo from './HowTo'
import PlayStrip,{YourTurn} from './PlayStrip'
import type {Art} from './world3d/cardFaces'
import type {Placed} from './world3d/cardTable'

/** A card's painting for the 3D table: its day side in front, and its night side behind if it has one. */
const art=(c:Card):Art=>c.other?c.dark?{card:c.other,night:{hue:c.hue,face:c.face}}:{card:{hue:c.hue,face:c.face},night:c.other}:{card:c}
export type LastResult={won:boolean;score:number;winner:string|null;left:number}

const LampArt=()=><svg className="lamp-art" viewBox="0 0 20 24" aria-hidden="true"><path d="M7 4h6M10 4V1M5 7h10l2 9-3 5H6l-3-5z"/></svg>
/** KONO Last Card (rules in store/lastCard), in any of its modes but golf, against easy robots. */
export default function LastCardGame({ref,mode,boxes=false,sound,onEnd}:{ref:Ref<GameHandle>;mode:Mode;/** With surprise boxes */boxes?:boolean;sound:boolean;onEnd:(r:LastResult)=>void}){
 const [g,setG]=useState<Last>(()=>newLast(mode,Math.random,boxes)),[no,setNo]=useState<number|null>(null),[flat,setFlat]=useState(false)
 // The card about to go down, and what's been chosen for it so far.
 const [held,setHeld]=useState<{card:Card;pick:Choice}|null>(null)
 const table=useRef<TableHandle>(null);useTableCues(g,lastCue,sound,table,'cards',7)
 const speed=useSpeed(),how=useHowTo('last')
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
  if(g.winner!==null){const t=window.setTimeout(finish,4900);return()=>window.clearTimeout(t)}
  if(g.turn===0||g.ask||how.open)return
  // Long enough to read what just happened.
  const t=window.setTimeout(()=>{setHeld(null);setG(s=>s.turn===0||s.winner!==null||s.ask?s:robotPlay(s,Math.random))},(g.drawn?1000:leaps(g)===1?3500:leaps(g)===3?2300:1800)*speed.pace)
  return()=>window.clearTimeout(t)
 },[g,speed.pace,how.open])
 // A surprise box opening over the table.
 const [opening,setOpening]=useState<{id:number;kind:PowerKind}|null>(null)
 useEffect(()=>{if(!opening)return;const t=window.setTimeout(()=>setOpening(null),2300);return()=>window.clearTimeout(t)},[opening])
 useEffect(()=>{if(opening)return playBeats([{s:'rattle',seat:0},{s:'unwrap',seat:0,at:560}],sound)},[opening]) // eslint-disable-line react-hooks/exhaustive-deps -- once for each box
 const unwrap=(id:number)=>{const b=g.powers?.boxes[0].find(x=>x.id===id);if(!b)return;setOpening({id,kind:b.kind});setG(openBox(g,0,id));haptic('great')}
 const useBox=(id:number)=>{const b=g.powers?.boxes[0].find(x=>x.id===id);if(b&&canUse(g,0,b.kind)){setHeld(null);setOpening(null);setG(spendPower(g,0,id,Math.random))}}
 useEffect(()=>{if(no===null)return;const t=window.setTimeout(()=>setNo(null),420);return()=>window.clearTimeout(t)},[no])
 /** Puts the card down, or waits for what's still to choose. */
 const go=(card:Card,pick:Choice)=>{
  const n=needs(g,card);if((n.to||n.pair)&&pick.to===undefined||n.pair&&pick.to2===undefined||n.lamps>(pick.lamps?.length??0)||n.hue&&!pick.hue){setHeld({card,pick});return}
  setHeld(null);setG(play(g,card.id,pick,Math.random,0))
 }
 const put=(c:Card)=>{
  if(g.ask?.kind==='give'){setG(answer(g,{give:c.id},Math.random));return}
  if(!can.some(x=>x.id===c.id)&&!twins.some(x=>x.id===c.id)){if(mine){setNo(c.id);tableSound('nope',sound,{seat:0})}return}
  go(c,{})
 }
 const want=held?needs(g,held.card):null,choosing=want&&(want.to||want.pair)&&(held!.pick.to===undefined||want.pair&&held!.pick.to2===undefined),pointing=g.ask?.kind==='point'
 const pickable=pointing?others(g,0):choosing?(want!.pair?others(g,-1):others(g,0)).filter(i=>i!==held!.pick.to):[]
 const choose=(i:number)=>{if(pointing){setG(answer(g,{to:i},Math.random));return}if(held)go(held.card,held.pick.to===undefined?{...held.pick,to:i}:{...held.pick,to2:i})}
 const lighting=!!held&&!choosing&&want!.lamps>(held.pick.lamps?.length??0),lamp=(k:number)=>{if(held&&lighting&&g.lamps?.[k]!==0&&!held.pick.lamps?.includes(k)){tableSound('pick',sound,{seat:0});go(held.card,{...held.pick,lamps:[...(held.pick.lamps??[]),k]})}}
 const naming=g.ask?.kind==='roulette'||held&&!choosing&&!lighting&&want?.hue
 const h=g.last
 const mood=(i:number):RobotMood=>g.gone[i]?'asleep':g.winner!==null?(g.winner===i||g.winner===partner(g,i)?'happy':'sad'):h.to===i&&h.card?.face==='nap'?'asleep':h.to===i&&h.count?'sad':g.turn===i?'think':'idle'
 const note=(i:number)=>g.winner!==null&&g.hands[i].length?'−'+g.hands[i].reduce((n,c)=>n+cardPoints(c),0):g.gone[i]?(g.mode==='team'?'Finished!':'Out!'):g.hands[i].length===1&&g.called[i]?'Last card!':h.to===i&&h.count?'+'+h.count:h.to===i&&h.card?.face==='nap'?'Zzz':null
 const badge=(i:number)=>g.mode==='team'?(i===2?'💛':'🔷'):g.link?.includes(i)?'🔗':g.powers?.frozen===i?'❄️':g.powers?.umbrella[i]?'☂️':undefined
 const hand=useMemo(()=>[...g.hands[0]].sort((a,b)=>(a.hue?HUES.indexOf(a.hue):9)-(b.hue?HUES.indexOf(b.hue):9)||String(a.face).localeCompare(String(b.face))),[g.hands])
 const mayDraw=mine&&!g.drawn&&!held
 // Who the light is on: whoever is playing until their card is down, and then whoever is next. And what's been played.
 const up=g.winner!==null?-1:g.ask?0:g.turn
 const {light,plays}=useFollow<Last,Card|string>(g,up,(old,x)=>{
  const h=x.last;if(h===old.last||h.what==='deal')return null
  const wait=h.what==='power'?1100:leaps(x)===1?2500:leaps(x)===3?1350:900,by=h.what==='forgot'?old.turn:h.who,put=x.stack.length!==old.stack.length||x.heap?.length!==old.heap?.length
  return {who:by,ms:wait*speed.pace,what:h.what==='power'?'🎁':h.what==='pass'?'Kept it':put&&h.card?h.card:h.what==='draw'?(h.count?'+'+h.count:'Pass'):undefined}
 })
 // Where every card is on the 3D table.
 const moods=[1,2,3,4].filter(i=>i<g.hands.length).map(mood).join()
 const view=useMemo(()=>{
  const pile=(g.heap??g.stack).slice(-7),cards:Placed[]=[...pile.map((card,i)=>({id:card.id,art:art(card),at:'stack' as const,seat:0,i,n:pile.length,over:card.dark,leap:i===pile.length-1?leaps(g):0})),...g.hands.flatMap((list,seat)=>(seat?list:hand).map((card,i)=>({id:card.id,art:art(card),at:seat?(g.winner!==null?'front' as const:'hand' as const):'mine' as const,seat,i,n:list.length,over:card.dark})))]
  return {active:light,moods:moods.split(',') as RobotMood[],dir:g.dir,pile:g.pile.length,cards,dark:g.dark,tint:tintOf(g),must:mayDraw&&!playable(g).length,lamps:g.lamps??undefined,boxes:g.powers?.boxes.map(b=>b.length),invite:mayDraw?'pile' as const:undefined}
 },[g,moods,hand,mayDraw,light])
 // What picking up is called here.
 const pickWord=g.heap?'Take the heap ('+g.heap.length+')':g.owed?'Pick up '+g.owed.n:g.mode==='pop'?'Turn over a bubble':g.mode==='cannon'?'Press the cannon':'Pick up'
 const pickAria=g.heap||g.owed||g.mode==='pop'||g.mode==='cannon'?pickWord:'Pick up a card, '+g.pile.length+' left'
 const pickUp=()=>{setHeld(null);setG(draw(g,Math.random))},noPick=!mine||!!g.drawn,asking=mine&&!can.length
 // A tap on the table itself: pick up from the pile, choose a robot, or just say hello.
 const tapped=(t:Tap)=>{
  if(typeof t==='object'&&'lamp' in t){if(lighting)lamp(t.lamp);return}
  if(typeof t==='object'){if(pickable.includes(t.robot))choose(t.robot);else{table.current?.tickle(t.robot);tableSound('hello',sound,{seat:t.robot,bot:g.bots[t.robot]})}}
  else if(t==='pile'){if(mayDraw)pickUp();else tableSound('nope',sound,{seat:0})}
 }
 const mayPlay=(c:Card)=>g.ask?.kind==='give'||can.some(x=>x.id===c.id)||twins.some(x=>x.id===c.id),find=(id:number)=>g.hands[0].find(c=>c.id===id)
 const fan=useRef<HTMLDivElement>(null),toss=useThrow({sound,can:id=>{const c=find(id);return !!c&&mayPlay(c)},drop:id=>{const c=find(id);if(!c||!mayPlay(c))return false;put(c);return true}})
 useMakeRoom(fan,hand.map(c=>c.id).join())
 const state=<ul className="table-status" aria-label="On the table">
  {g.owed&&<li>⛈️ +{g.owed.n} waiting</li>}
  {g.heap&&<li>📚 Heap: {g.heap.length}</li>}
  {g.link&&<li>🔗 {name(g,g.link[0])} + {name(g,g.link[1])}</li>}
  {g.mode==='pop'&&<li>🫧 {g.shown.length?g.shown.join(' + ')+(g.shown.length>1?' = '+g.shown.reduce<number>((n,x)=>n+Number(x),0):''):'No bubbles yet'}</li>}
  {g.dark&&<li>🌙 Night side</li>}
  {g.lamps?.map((w,k)=>w>=0&&<li key={k} className={'is-lamp is-'+LAMPS[k].hue}><i aria-hidden="true"/><span>{LAMPS[k].word} <b>{w===0?'yours':name(g,w)}</b></span></li>)}
  {g.powers?.umbrella[0]&&<li>☂️ Umbrella up</li>}
  {g.powers?.frozen===0&&<li>❄️ You’ll miss a turn</li>}
  {g.powers?.again&&g.turn===0&&<li>🔁 You go again</li>}
 </ul>
 const on=g.heap?g.heap[g.heap.length-1]:top(g),hue=g.heap?on.hue??g.hue:g.hue
 const color=g.mode==='wild'?null:<span className={'hue-now is-'+hue+(g.dark?' is-night':'')}><Sign hue={hue}/>{hueName(hue,g.dark)}</span>
 // What you can do now, said plainly.
 const fitsNow='Your turn! Tap '+(g.mode==='wild'?'any card.':can.length===1?'the glowing card.':'a glowing card: '+(g.heap||g.owed?'one that can go on top.':hueName(hue,g.dark)+(typeof on.face==='number'?' or '+on.face:on.hue?' or another '+faceName(on.face):'')+'.'))
 const prompt=choosing?(want!.pair?held!.pick.to===undefined?'Who do you tie together? Pick the first.':'And the second?':'Who? Tap someone.'):lighting?(want!.lamps>1?held!.pick.lamps?.length?'And which other lantern?':'Which two lanterns? Pick the first.':'Which lantern do you want?'):naming?'Pick a color.':pointing||g.ask?'':mine?(g.drawn?'It fits! '+(g.mode==='storm'?'Play it.':'Play it or keep it?'):can.length?fitsNow:g.owed?'You can’t add to it.':g.heap?'Nothing matches the heap.':'Nothing fits. Tap “'+pickWord+'”.'):twins.length?'You have the twin. Jump in!':g.winner===null&&nextUp(g)===0?'You’re next.':''
 return <div className={'break-game card-table is-last'+(flat?'':' is-deep')+(g.dark?' is-dark-side':'')} data-turn={g.ask?0:g.turn} data-hue={hue} data-mode={mode} data-ask={g.ask?.kind}>
  <PlayStrip plays={plays} bot={i=>g.bots[i]} show={x=>typeof x==='string'?<b className="strip-word">{x}</b>:<PlayCard c={x}/>} fast={speed.fast} onSpeed={speed.flip} onHelp={how.show}/>
  {how.open&&<HowTo game="last" title={'How to play '+MODES.find(m=>m.id===mode)!.name} extra={mode==='classic'?undefined:MODES.find(m=>m.id===mode)!.how} onClose={how.close}/>}
  <YourTurn on={!how.open&&light===0&&mine&&!g.drawn}/>
  {!flat?<div className="table-wrap"><Table3D ref={table} sound={sound} onTap={tapped} prop={mode==='cannon'?'cannon':mode==='pop'?'bubbles':mode==='grab'?'lanterns':null} game="last" bots={bots} view={view} onFail={()=>setFlat(true)} label={i=>{const n=g.hands[i].length;return <RobotTag bot={g.bots[i]} badge={badge(i)} active={light===i} note={note(i)} onPick={pickable.includes(i)?()=>choose(i):undefined} pickLabel={'Choose '+name(g,i)}><b aria-label={n+(n===1?' card':' cards')}>{n}</b></RobotTag>}}/>{state}{color}</div>
  :<><ul className="robot-row" aria-label="Other players">{seats.map(i=>{const n=g.hands[i].length;return <RobotSeat key={i} i={g.bots[i]} mood={mood(i)} active={light===i} note={note(i)} onPick={pickable.includes(i)?()=>choose(i):undefined} pickLabel={'Choose '+name(g,i)}>
   <span className="robot-hand" role="img" aria-label={n+(n===1?' card':' cards')}>{Array.from({length:Math.min(n,7)},(_,k)=><i key={k} style={{'--k':k-(Math.min(n,7)-1)/2} as CSSProperties}/>)}<b>{n}</b></span>
  </RobotSeat>})}</ul>
  <div className={'table-middle'+(g.dir===1?'':' is-back')}>
   <svg className="table-ring" viewBox="0 0 380 128" aria-hidden="true"><path d="M36 58C40 22 90 10 128 8M252 8C300 10 340 24 344 58M344 72C340 104 300 118 252 120M128 120C90 118 40 104 36 72"/><path className="tip" d="M241 1l12 7-10 10M139 127l-12-7 10-10"/></svg>
   <span className={'draw-pile'+(asking?' is-asking':'')} aria-hidden="true"><i/><i/><b/></span>
   <span className="played" role="img" aria-label={'On the pile: '+cardName(on)}>{(g.heap??g.stack).slice(-4).map((c,i,l)=><span key={c.id} className={i===l.length-1&&h.n>0?'is-new':undefined} data-from={i===l.length-1?h.who:undefined} style={{'--r':(c.id*47)%30-15+'deg','--x':(c.id*31)%11-5+'px'} as CSSProperties}><PlayCard c={c} as={i===l.length-1&&g.mode!=='wild'?hue:undefined}/></span>)}</span>
   {color}{state}
  </div></>}
  {opening&&<BoxOpening key={opening.id} kind={opening.kind}/>}
  <p className="table-line" role="status">{opening?'Inside: '+POWERS[opening.kind].name+'. '+POWERS[opening.kind].does:<><span>{g.told}</span> {prompt&&<b>{prompt}</b>}</>}</p>
  <section className={'my-seat'+(mine||g.ask||twins.length?' is-up':'')} aria-label="Your cards">
   {lighting?<div className="hue-pick is-lamps" role="group" aria-label="Pick a lantern">{LAMPS.map((l,k)=><button type="button" key={k} className={'is-'+l.hue} disabled={g.lamps![k]===0||held!.pick.lamps?.includes(k)} aria-label={l.name+', keeps off '+l.word+(g.lamps![k]<0?'':', '+(g.lamps![k]===0?'yours':name(g,g.lamps![k])+' has it'))} onClick={()=>lamp(k)}><LampArt/>{l.word}<small>{held!.pick.lamps?.includes(k)?'picked':g.lamps![k]<0?'free':g.lamps![k]===0?'yours':name(g,g.lamps![k])}</small></button>)}<button type="button" className="is-back" onClick={()=>setHeld(null)}>Back</button></div>
   :naming?<div className="hue-pick" role="group" aria-label="Pick a color">{HUES.map(x=><button type="button" key={x} className={'is-'+x+(g.dark?' is-night':'')} onClick={()=>g.ask?setG(answer(g,{hue:x},Math.random)):held&&go(held.card,{...held.pick,hue:x})}><Sign hue={x}/>{hueName(x,g.dark)}</button>)}{held&&<button type="button" className="is-back" onClick={()=>setHeld(null)}>Back</button>}</div>
   :<div className="table-buttons">{choosing?<>{pickable.includes(0)&&<button type="button" className="is-calm" onClick={()=>choose(0)}>Choose yourself</button>}<span className="hand-count">Tap a player</span><button type="button" className="is-calm" onClick={()=>setHeld(null)}>Back</button></>
    :g.ask?<span className="hand-count">{g.ask.kind==='give'?'Tap the card you want to pass':'Tap who you point at'}</span>
    :g.drawn&&mine?<><button type="button" className="is-go" onClick={()=>put(g.drawn!)}>Play it</button>{g.mode!=='storm'&&<button type="button" className="is-calm" onClick={()=>setG(keep(g,Math.random))}>Keep it</button>}</>
    :<><span className="hand-count">{g.gone[0]?(g.mode==='team'?'You’re done! Go, '+name(g,2)+'!':'You’re out'):g.called[0]&&g.hands[0].length<=2?'📣 Called it!':g.hands[0].length+(g.hands[0].length===1?' card':' cards')}</span>
     {canCall(g,0)&&<button type="button" className="is-go is-shout" onClick={()=>setG(call(g,0))}>Last card!</button>}
     <button type="button" className={'is-calm'+(asking?' is-shout':'')} disabled={noPick} aria-label={pickAria} onClick={pickUp}>{pickWord}</button></>}</div>}
   <PowerTray g={g} onOpen={unwrap} onUse={useBox}/>
   <div className="my-hand" ref={fan} {...toss} style={{'--n':hand.length} as CSSProperties}>{hand.map((c,i)=>{const give=g.ask?.kind==='give',ok=give||can.some(x=>x.id===c.id),twin=twins.some(x=>x.id===c.id);return <button type="button" key={c.id} data-card={c.id} data-throw={ok||twin?c.id:undefined} className={(ok?'is-ok':mine?'is-no':'')+(twin?' is-ok is-twin':'')+(no===c.id?' is-shaking':'')+(g.drawn?.id===c.id?' is-drawn':'')+(held?.card.id===c.id?' is-held':'')} style={{'--i':i-(hand.length-1)/2,'--k':i%7} as CSSProperties} aria-label={cardName(c)+(twin?', jump in':mine&&!ok?', doesn’t fit':'')} onClick={()=>put(c)}><PlayCard c={c}/></button>})}</div>
  </section>
 </div>
}
