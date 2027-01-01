import {useEffect,useImperativeHandle,useMemo,useRef,useState,type CSSProperties,type Ref} from 'react'
import './card-games.css'
import {bestLets,BOTS,canClaim,claims,drawTile,kindName,kindOf,kongOwn,letGo,mahjongPlaces,newMahjong,nextHand,own,robotTurn,settle,shown,tileName,waits,who,winOwn,type Claim,type Mahjong} from '../store/mahjong'
import type {GameHandle} from './GameScreen'
import type {RobotMood} from '../store/cardRobots'
import {RobotSeat,RobotTag} from './CardRobots'
import {tileUrl} from './tileArt'
import Table3D,{type TableHandle,type Tap} from './Table3D'
import {mahjongCue} from '../store/tableCues'
import {tableSound} from '../tableSounds'
import {useMakeRoom,useTableCues,useThrow} from './tableFeel'
import type {Placed} from './world3d/cardTable'

const Tile=({t,small=false,named=true}:{t:number;small?:boolean;named?:boolean})=><span className={'mah-tile'+(small?' is-small':'')} role={named?'img':undefined} aria-label={named?tileName(t):undefined} style={{backgroundImage:`url(${tileUrl(kindOf(t))})`}}/>
const SEATED=BOTS.slice(1),HELP='kono-mahjong-help'

/** KONO Mahjong (rules in store/mahjong): four sets and a pair, any way you like, against three easy robots. */
export default function MahjongGame({ref,hands,sound,onEnd}:{ref:Ref<GameHandle>;hands:number;sound:boolean;onEnd:(r:{score:number;place:number;finished:boolean;table:{name:string;total:number}[]})=>void}){
 const [g,setG]=useState<Mahjong>(()=>newMahjong(hands,Math.random)),[flat,setFlat]=useState(false),[picked,setPicked]=useState<number|null>(null)
 // The hint: which tile you can best spare (kept on this device; on to begin with).
 const [help,setHelp]=useState(()=>{try{return localStorage.getItem(HELP)!=='0'}catch{return true}})
 const table=useRef<TableHandle>(null);useTableCues(g,mahjongCue,sound,table,'tiles',0)
 const now=useRef(g),ended=useRef(false),end=useRef(onEnd)
 useEffect(()=>{now.current=g;end.current=onEnd},[g,onEnd])
 const finish=(finished:boolean)=>{if(ended.current)return;ended.current=true;const s=now.current,order=mahjongPlaces(s);end.current({score:s.totals[0],place:order.indexOf(0)+1,finished,table:order.map(i=>({name:who(i),total:s.totals[i]}))})}
 useImperativeHandle(ref,()=>({end:()=>finish(now.current.over)}),[])
 const asked=g.phase==='claim'&&canClaim(g,0),mine=g.phase==='let'&&g.turn===0,can=claims(g,0),self=own(g,0)
 useEffect(()=>{
  if(ended.current||g.phase==='done'||asked||mine)return
  const t=window.setTimeout(()=>{setPicked(null);setG(s=>s.phase==='claim'?settle(s,{kind:'pass'},Math.random):s.turn===0?drawTile(s):robotTurn(s,Math.random))},g.phase==='claim'?1050:g.phase==='draw'?260:g.melds.flat().length&&/^(Pong|Chow|Kong)/.test(g.told)?1300:620)
  return()=>window.clearTimeout(t)
 },[g,asked,mine])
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
 const view=useMemo(()=>{
  const cards:Placed[]=[],open=g.phase==='claim'?g.last?.tile:undefined,add=(t:number,at:Placed['at'],seat:number,i:number,n:number,over=false)=>cards.push({id:t,art:{tile:kindOf(t)},at,seat,i,n,over})
  g.ponds.forEach((p,s)=>p.forEach((t,i)=>add(t,t===open?'show':'pond',s,i,p.length)))
  g.hands.forEach((h,s)=>{const called=g.melds[s].flatMap(m=>m.tiles.map((t,i)=>({t,over:!!m.hidden&&(i===0||i===3)}))),n=s?h.length+called.length:called.length;if(s)h.forEach((t,i)=>add(t,g.win?.who===s?'meld':'rack',s,i,n));else for(const t of h)add(t,'mine',0,0,1);called.forEach((c,i)=>add(c.t,'meld',s,(s?h.length:0)+i,n,c.over))})
  return {active:g.phase==='done'?-1:asked?0:g.turn,moods:moods.split(',') as RobotMood[],dir:1 as const,pile:g.wall.length,cards}
 },[g,moods,asked])
 const prompt=g.phase==='done'?'':asked?'Take it?':mine?(self.win?'You can win!':picked!==null?'Tap it again to let it go.':g.told.startsWith('You drew')?'Tap one, or slide it up, to let it go.':'Now let one go.'):''
 return <div className={'break-game card-table is-mahjong'+(flat?'':' is-deep')} data-turn={g.turn} data-phase={g.phase} data-asked={asked?'':undefined}>
  {!flat?<div className="table-wrap"><Table3D ref={table} onTap={tapped} game="tiles" bots={SEATED} view={view} onFail={()=>setFlat(true)} label={i=><RobotTag bot={BOTS[i]} active={g.turn===i&&g.phase!=='done'&&!asked} note={note(i)}><b aria-label={g.totals[i]+' points'}>{g.totals[i]}</b></RobotTag>}/>
   <ul className="table-status" aria-label="On the table"><li>{g.wall.length} tiles left</li></ul></div>
  :<><ul className="robot-row" aria-label="Other players">{[1,2,3].map(i=><RobotSeat key={i} i={BOTS[i]} mood={mood(i)} active={g.turn===i&&g.phase!=='done'} note={note(i)}><span className="robot-score">{g.totals[i]}</span><span className="mah-row">{g.melds[i].flatMap(m=>m.tiles).map(t=><Tile key={t} t={t} small/>)}</span></RobotSeat>)}</ul>
   <div className="mah-ponds" role="group" aria-label="Tiles let go">{g.ponds.flat().map(t=><Tile key={t} t={t} small/>)}</div></>}
  <p className="table-line" role="status">{g.told} {prompt}</p>
  <section className={'my-seat'+(asked||mine?' is-up':'')} aria-label="Your tiles">
   {g.phase==='done'?<div className="mah-end">
     {g.win?<><b>{g.win.who===0?'Your winning hand':who(g.win.who)+'’s winning hand'}</b><div className="mah-row">{g.melds[g.win.who].map((m,i)=><span key={i} className="mah-set">{m.tiles.map(t=><Tile key={t} t={t} small/>)}</span>)}{g.hands[g.win.who].map(t=><Tile key={t} t={t} small/>)}</div><ul className="mah-points">{g.win.bonuses.map(b=><li key={b.name}><span>{b.name}</span><b>+{b.points}</b></li>)}</ul></>:<b>Nobody wins this hand</b>}
     <div className="table-buttons">{g.over?<button type="button" className="is-go" onClick={()=>finish(true)}>See the results</button>:<button type="button" className="is-go" onClick={()=>{setPicked(null);setG(nextHand(g,Math.random))}}>Next hand</button>}</div></div>
   :<>{!asked&&<header>{hands>1&&<b>Hand {g.hand} of {hands}</b>}<span className="my-total">{g.totals[0]}<small> points</small></span><button type="button" className="mah-help" aria-pressed={help} onClick={()=>{setHelp(!help);try{localStorage.setItem(HELP,help?'0':'1')}catch{/* not kept */}}}>💡 Hints</button></header>}
    {asked?<div className="mah-claim" role="group" aria-label={'Take '+tileName(g.last!.tile)}><Tile t={g.last!.tile}/><div className="table-buttons">{can.win&&<button type="button" className="is-go is-shout" onClick={()=>answer({kind:'win'})}>Win!</button>}{can.pong&&<button type="button" className="is-go" onClick={()=>answer({kind:'pong'})}>Pong</button>}{can.kong&&<button type="button" className="is-go" onClick={()=>answer({kind:'kong'})}>Kong</button>}{can.chows.map(c=><button type="button" key={c.join()} className="is-go is-chow" aria-label={'Chow with '+tileName(c[0])+' and '+tileName(c[1])} onClick={()=>answer({kind:'chow',with:c})}>Chow<span aria-hidden="true">{c.map(t=><Tile key={t} t={t} small named={false}/>)}</span></button>)}<button type="button" className="is-calm" onClick={()=>answer({kind:'pass'})}>Pass</button></div></div>
    :mine&&(self.win||self.kongs.length>0)&&<div className="table-buttons">{self.win&&<button type="button" className="is-go is-shout" onClick={()=>setG(winOwn(g))}>Win!</button>}{self.kongs.map(k=><button type="button" key={k} className="is-calm" onClick={()=>{setPicked(null);setG(kongOwn(g,k))}}>Kong: {kindName(k)}</button>)}</div>}
    {g.melds[0].length>0&&<div className="mah-row" role="group" aria-label="Your sets on the table">{g.melds[0].map((m,i)=><span key={i} className="mah-set">{m.tiles.map(t=><Tile key={t} t={t} small/>)}</span>)}</div>}
    <div className="mah-hand" ref={rack} {...toss} role="group" aria-label="Your hand">{hand.map((t,i)=><button type="button" key={t} data-card={t} data-throw={mine?t:undefined} style={{'--k':i%7} as CSSProperties} disabled={!mine} className={(t===picked?'is-picked':'')+(t===g.drawn&&mine?' is-new':'')+(t===hint?' is-hint':'')} aria-pressed={t===picked} aria-label={tileName(t)+(t===g.drawn&&mine?', just drawn':'')+(t===hint?', a good one to let go':'')} onClick={()=>tap(t)}><Tile t={t} named={false}/></button>)}</div>
    {(!asked||ready.length>0)&&<p className="table-tip">{ready.length?<span className="mah-ready"><b>{mine?'Then you’re ready for':'Ready! You win with'}</b>{ready.map(k=><Tile key={k} t={k*4} small/>)}</span>:'Four sets and a pair wins. A set is three the same, or three in a row.'}</p>}</>}
  </section>
 </div>
}
