import {useEffect,useImperativeHandle,useMemo,useRef,useState,type CSSProperties,type Ref} from 'react'
import './card-games.css'
import {bestLets,BOTS,counts,canClaim,claims,drawTile,kindName,kindOf,kongOwn,letGo,mahjongPlaces,newMahjong,nextHand,own,robotTurn,settle,shown,sortOut,tileName,waits,who,winOwn,type Claim,type Mahjong} from '../store/mahjong'
import type {GameHandle} from './GameScreen'
import type {RobotMood} from '../store/cardRobots'
import {RobotSeat,RobotTag} from './CardRobots'
import {tileUrl} from './tileArt'
import Table3D,{type TableHandle,type Tap} from './Table3D'
import {mahjongCue} from '../store/tableCues'
import {tableSound} from '../tableSounds'
import {useFollow,useHowTo,useMakeRoom,useSpeed,useTableCues,useThrow} from './tableFeel'
import HowTo,{HowButton} from './HowTo'
import {YourTurn} from './PlayStrip'
import type {Placed} from './world3d/cardTable'

const Tile=({t,small=false,named=true}:{t:number;small?:boolean;named?:boolean})=><span className={'mah-tile'+(small?' is-small':'')} role={named?'img':undefined} aria-label={named?tileName(t):undefined} style={{backgroundImage:`url(${tileUrl(kindOf(t))})`}}/>
const SEATED=BOTS.slice(1),HELP='kono-mahjong-help'

/** KONO Mahjong (rules in store/mahjong): four sets and a pair, any way you like, against three easy robots. */
export default function MahjongGame({ref,hands,sound,onEnd}:{ref:Ref<GameHandle>;hands:number;sound:boolean;onEnd:(r:{score:number;place:number;finished:boolean;table:{name:string;total:number}[]})=>void}){
 const [g,setG]=useState<Mahjong>(()=>newMahjong(hands,Math.random)),[flat,setFlat]=useState(false),[picked,setPicked]=useState<number|null>(null)
 // The hint: which tile you can best spare (kept on this device; on to begin with).
 const [help,setHelp]=useState(()=>{try{return localStorage.getItem(HELP)!=='0'}catch{return true}})
 const table=useRef<TableHandle>(null);useTableCues(g,mahjongCue,sound,table,'tiles',0)
 const speed=useSpeed(),how=useHowTo('mahjong')
 const now=useRef(g),ended=useRef(false),end=useRef(onEnd)
 useEffect(()=>{now.current=g;end.current=onEnd},[g,onEnd])
 const finish=(finished:boolean)=>{if(ended.current)return;ended.current=true;const s=now.current,order=mahjongPlaces(s);end.current({score:s.totals[0],place:order.indexOf(0)+1,finished,table:order.map(i=>({name:who(i),total:s.totals[i]}))})}
 useImperativeHandle(ref,()=>({end:()=>finish(now.current.over)}),[])
 const asked=g.phase==='claim'&&canClaim(g,0),mine=g.phase==='let'&&g.turn===0,can=claims(g,0),self=own(g,0)
 useEffect(()=>{
  if(ended.current||g.phase==='done'||asked||mine||how.open)return
  const t=window.setTimeout(()=>{setPicked(null);setG(s=>s.phase==='claim'?settle(s,{kind:'pass'},Math.random):s.turn===0?drawTile(s):robotTurn(s,Math.random))},(g.phase==='claim'?1500:g.phase==='draw'?420:g.melds.flat().length&&/^(Pong|Chow|Kong)/.test(g.told)?2000:1100)*speed.pace)
  return()=>window.clearTimeout(t)
 },[g,asked,mine,speed.pace,how.open])
 const answer=(c:Claim)=>{setPicked(null);setG(settle(g,c,Math.random))}
 const hint=useMemo(()=>help&&mine?bestLets(g.hands[0],g.melds[0].length,shown(g))[0]:undefined,[g,help,mine])
 const ready=useMemo(()=>g.phase==='done'?[]:mine?(picked!==null?waits(g.hands[0].filter(t=>t!==picked),g.melds[0].length):[]):waits(g.hands[0],g.melds[0].length),[g,mine,picked])
 const tap=(t:number)=>{if(!mine)return;if(picked===t){setPicked(null);setG(letGo(g,t))}else{setPicked(t);tableSound('pick',sound,{seat:0})}}
 // The tile just drawn waits at the end, apart from the others.
 const hand=mine&&g.drawn!==null?[...g.hands[0].filter(t=>t!==g.drawn),g.drawn]:g.hands[0]
 // Slide a tile up to let it go in one move.
 const rack=useRef<HTMLDivElement>(null),toss=useThrow({sound,can:()=>mine,drop:t=>{if(!mine||!g.hands[0].includes(t))return false;setPicked(null);setG(letGo(g,t));return true}})
 useMakeRoom(rack,hand.join())
 const tapped=(t:Tap)=>{if(typeof t==='object'&&'robot' in t){table.current?.tickle(t.robot);tableSound('hello',sound,{seat:t.robot,bot:BOTS[t.robot]})}}
 const mood=(i:number):RobotMood=>g.phase==='done'?(g.win?.who===i?'happy':g.win?.from===i?'sad':'idle'):g.turn===i&&g.phase!=='claim'?'think':'idle'
 const word=/^(Pong|Chow|Kong|Mahjong)!/.exec(g.told)?.[0],note=(i:number)=>word&&(g.win?g.win.who===i:g.turn===i)?word:null
 const moods=[1,2,3].map(mood).join()
 // The light stays on whoever let a tile go until it's down.
 const {light}=useFollow<Mahjong,never>(g,g.phase==='done'?-1:asked?0:g.turn,(old,x)=>x.last&&x.last!==old.last&&x.ponds.flat().length>old.ponds.flat().length?{who:x.last.by,ms:900*speed.pace}:null)
 // What you've got so far: finished sets (called ones too) and a pair, marked in your hand and counted.
 const made=useMemo(()=>sortOut(g.hands[0]),[g]),inSet=new Set(made.sets.flat()),inPair=new Set(made.pair),sets=Math.min(4,made.sets.length+g.melds[0].length)
 const gone=useMemo(()=>counts([...shown(g),...g.hands[0]]),[g])
 const view=useMemo(()=>{
  const cards:Placed[]=[],open=g.phase==='claim'?g.last?.tile:undefined,add=(t:number,at:Placed['at'],seat:number,i:number,n:number,over=false)=>cards.push({id:t,art:{tile:kindOf(t)},at,seat,i,n,over})
  g.ponds.forEach((p,s)=>p.forEach((t,i)=>add(t,t===open?'show':'pond',s,i,p.length)))
  g.hands.forEach((h,s)=>{const called=g.melds[s].flatMap(m=>m.tiles.map((t,i)=>({t,over:!!m.hidden&&(i===0||i===3)}))),n=s?h.length+called.length:called.length;if(s)h.forEach((t,i)=>add(t,g.win?.who===s?'meld':'rack',s,i,n));else for(const t of h)add(t,'mine',0,0,1);called.forEach((c,i)=>add(c.t,'meld',s,(s?h.length:0)+i,n,c.over))})
  return {active:light,fresh:g.ponds[g.last?.by??0].at(-1)===g.last?.tile?g.last?.tile:undefined,console:{names:['You',...SEATED.map((_,i)=>who(i+1))],points:g.totals},moods:moods.split(',') as RobotMood[],dir:1 as const,pile:g.wall.length,cards}
 },[g,moods,light])
 const prompt=g.phase==='done'?'':asked?(can.win?'That’s your winning tile!':'You can use it. Want it?'):mine?(self.win?'You can win! Tap “Win!”':picked!==null?'Tap it again to let it go.':'Your turn! Tap the tile you need least.'):''
 return <div className={'break-game card-table is-mahjong'+(flat?'':' is-deep')} data-turn={g.turn} data-phase={g.phase} data-asked={asked?'':undefined}>
  {!flat?<div className="table-wrap"><Table3D ref={table} onTap={tapped} game="tiles" bots={SEATED} view={view} onFail={()=>setFlat(true)} label={i=><RobotTag bot={BOTS[i]} face={mood(i)} active={light===i} note={note(i)}><b className="is-hidden-look" aria-label={g.totals[i]+' points'}>{g.totals[i]}</b></RobotTag>}/></div>
  :<><ul className="robot-row" aria-label="Other players">{[1,2,3].map(i=><RobotSeat key={i} i={BOTS[i]} mood={mood(i)} active={g.turn===i&&g.phase!=='done'} note={note(i)}><span className="robot-score">{g.totals[i]}</span><span className="mah-row">{g.melds[i].flatMap(m=>m.tiles).map(t=><Tile key={t} t={t} small/>)}</span></RobotSeat>)}</ul>
   <div className="mah-ponds" role="group" aria-label="Tiles let go">{g.ponds.flat().map(t=><Tile key={t} t={t} small/>)}</div></>}
  {how.open&&<HowTo game="mahjong" title="How to play KONO Mahjong" onClose={how.close}/>}
  <YourTurn on={!how.open&&light===0&&mine&&!self.win}/>
  <p className="table-line" role="status"><span>{g.told}</span> {prompt&&<b>{prompt}</b>}</p>
  <section className={'my-seat'+(asked||mine?' is-up':'')} aria-label="Your tiles">
   {g.phase==='done'?<div className="mah-end">
     {g.win?<><b>{g.win.who===0?'Your winning hand':who(g.win.who)+'’s winning hand'}</b><div className="mah-row">{g.melds[g.win.who].map((m,i)=><span key={i} className="mah-set">{m.tiles.map(t=><Tile key={t} t={t} small/>)}</span>)}{g.hands[g.win.who].map(t=><Tile key={t} t={t} small/>)}</div><ul className="mah-points">{g.win.bonuses.map(b=><li key={b.name}><span>{b.name}</span><b>+{b.points}</b></li>)}</ul></>:<b>Nobody wins this hand</b>}
     <div className="table-buttons">{g.over?<button type="button" className="is-go" onClick={()=>finish(true)}>See the results</button>:<button type="button" className="is-go" onClick={()=>{setPicked(null);setG(nextHand(g,Math.random))}}>Next hand</button>}</div></div>
   :<>{!asked&&<header>{hands>1&&<b>Hand {g.hand} of {hands}</b>}<span className="mah-made" role="img" aria-label={sets+' of 4 sets'+(made.pair.length?' and a pair':', no pair yet')}>{[0,1,2,3].map(i=><i key={i} className={i<sets?'is-on':undefined}>{i<sets?'✓':''}</i>)}<small>sets</small><i className={'is-pair'+(made.pair.length?' is-on':'')}>{made.pair.length?'✓':''}</i><small>pair</small></span><HowButton onClick={how.show}/><button type="button" className="mah-help" aria-pressed={speed.fast} aria-label="Faster" onClick={speed.flip}>{speed.fast?'⏩':'▶️'}</button><button type="button" className="mah-help" aria-pressed={help} onClick={()=>{setHelp(!help);try{localStorage.setItem(HELP,help?'0':'1')}catch{/* not kept */}}}>💡 Hints</button></header>}
    {asked?<div className="mah-claim" role="group" aria-label={'Take '+tileName(g.last!.tile)}><Tile t={g.last!.tile}/><div className="table-buttons">{can.win&&<button type="button" className="is-go is-shout" onClick={()=>answer({kind:'win'})}>Win!</button>}{can.pong&&<button type="button" className="is-go is-chow" aria-label="Pong: three the same" onClick={()=>answer({kind:'pong'})}>Pong<span aria-hidden="true">{[0,1,2].map(i=><Tile key={i} t={g.last!.tile} small named={false}/>)}</span></button>}{can.kong&&<button type="button" className="is-go is-chow" aria-label="Kong: all four" onClick={()=>answer({kind:'kong'})}>Kong<span aria-hidden="true">{[0,1,2,3].map(i=><Tile key={i} t={g.last!.tile} small named={false}/>)}</span></button>}{can.chows.map(c=><button type="button" key={c.join()} className="is-go is-chow" aria-label={'Chow with '+tileName(c[0])+' and '+tileName(c[1])} onClick={()=>answer({kind:'chow',with:c})}>Chow<span aria-hidden="true">{[...c,g.last!.tile].sort((a,b)=>a-b).map(t=><Tile key={t} t={t} small named={false}/>)}</span></button>)}<button type="button" className="is-calm" onClick={()=>answer({kind:'pass'})}>No thanks</button></div></div>
    :mine&&(self.win||self.kongs.length>0)&&<div className="table-buttons">{self.win&&<button type="button" className="is-go is-shout" onClick={()=>setG(winOwn(g))}>Win!</button>}{self.kongs.map(k=><button type="button" key={k} className="is-calm" onClick={()=>{setPicked(null);setG(kongOwn(g,k))}}>Kong: {kindName(k)}</button>)}</div>}
    {g.melds[0].length>0&&<div className="mah-row" role="group" aria-label="Your sets on the table">{g.melds[0].map((m,i)=><span key={i} className="mah-set">{m.tiles.map(t=><Tile key={t} t={t} small/>)}</span>)}</div>}
    <div className="mah-hand" style={{'--n':hand.length} as CSSProperties} ref={rack} {...toss} role="group" aria-label="Your hand">{hand.map((t,i)=><button type="button" key={t} data-card={t} data-throw={mine?t:undefined} style={{'--k':i%7} as CSSProperties} disabled={!mine} className={(t===picked?'is-picked':'')+(t===g.drawn&&mine?' is-new':'')+(t===hint?' is-hint':'')+(inSet.has(t)?' is-set':inPair.has(t)?' is-two':'')} aria-pressed={t===picked} aria-label={tileName(t)+(t===g.drawn&&mine?', just drawn':'')+(inSet.has(t)?', in a set':inPair.has(t)?', your pair':'')+(t===hint?', a good one to let go':'')} onClick={()=>tap(t)}><Tile t={t} named={false}/></button>)}</div>
    {(!asked||ready.length>0)&&<p className="table-tip">{ready.length?<span className="mah-ready"><b>{mine?'Then you’re ready for':'Ready! You win with'}</b>{ready.map(k=><span key={k} className="mah-left"><Tile t={k*4} small/><small>{Math.max(0,4-gone[k])} left</small></span>)}</span>:<>Collect <b className="is-set">4 sets</b> (three the same, or three in a row) and <b className="is-two">1 pair</b>.</>}</p>}</>}
  </section>
 </div>
}
