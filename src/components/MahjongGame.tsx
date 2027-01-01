import {useEffect,useImperativeHandle,useMemo,useRef,useState,type CSSProperties,type Ref} from 'react'
import './card-games.css'
import './mahjong.css'
import {bestLets,BOTS,distance,counts,canClaim,claims,drawTile,kindName,kindOf,kongOwn,letGo,mahjongPlaces,nearly,newMahjong,nextHand,own,robotTurn,settle,shown,sortOut,tileName,waits,who,winOwn,type Claim,type Mahjong} from '../store/mahjong'
import type {GameHandle} from './GameScreen'
import type {RobotMood} from '../store/cardRobots'
import {RobotSeat,RobotTag} from './CardRobots'
import MahjongHand,{Tile} from './MahjongHand'
import MahjongCall,{MahjongScores,MahjongWin} from './MahjongCall'
import Table3D,{type TableHandle,type Tap} from './Table3D'
import {mahjongCue,mahjongTalk,WIN_SHOW} from '../store/tableCues'
import {tableSound} from '../tableSounds'
import {useFollow,useHowTo,useSpeed,useTableCues} from './tableFeel'
import HowTo,{HowButton} from './HowTo'
import {lookOf,lookPicture,readLook} from './mahjongLook'
import {YourTurn} from './PlayStrip'
import type {Placed} from './world3d/cardTable'

/** Calls and wins have a show of their own here (MahjongCall), so the table doesn't say the word as well. */
const cue:typeof mahjongCue=(old,g)=>{const c=mahjongCue(old,g);return /^(Pong|Chow|Kong|Tsumo|Ron)!/.test(c.word?.text??'')?{...c,word:undefined}:c}
const calm=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches
const SEATED=BOTS.slice(1),HELP='kono-mahjong-help'

/** KONO Mahjong (rules in store/mahjong): four sets and a pair, any way you like, against three easy robots. */
export default function MahjongGame({ref,hands,sound,onEnd}:{ref:Ref<GameHandle>;hands:number;sound:boolean;onEnd:(r:{score:number;place:number;finished:boolean;table:{name:string;total:number}[]})=>void}){
 const [g,setG]=useState<Mahjong>(()=>newMahjong(hands,Math.random)),[look]=useState(()=>lookOf(readLook())),[flat,setFlat]=useState(false),[picked,setPicked]=useState<number|null>(null)
 // The hint: which tile you can best spare (kept on this device; on to begin with).
 const [help,setHelp]=useState(()=>{try{return localStorage.getItem(HELP)!=='0'}catch{return true}})
 const table=useRef<TableHandle>(null);useTableCues(g,cue,sound,table,'tiles',0)
 const speed=useSpeed(),how=useHowTo('mahjong')
 const now=useRef(g),ended=useRef(false),end=useRef(onEnd)
 useEffect(()=>{now.current=g;end.current=onEnd},[g,onEnd])
 const finish=(finished:boolean)=>{if(ended.current)return;ended.current=true;const s=now.current,order=mahjongPlaces(s);end.current({score:s.totals[0],place:order.indexOf(0)+1,finished,table:order.map(i=>({name:who(i),total:s.totals[i]}))})}
 useImperativeHandle(ref,()=>({end:()=>finish(now.current.over)}),[])
 // The tiles come round at the start of a hand.
 const dealing=g.drawn===null&&!g.ponds.some(p=>p.length)&&!g.melds.some(m=>m.length)
 const asked=g.phase==='claim'&&canClaim(g,0),mine=g.phase==='let'&&g.turn===0,can=claims(g,0),self=own(g,0)
 useEffect(()=>{
  if(ended.current||g.phase==='done'||asked||mine||how.open)return
  const t=window.setTimeout(()=>{if(g.phase==='draw'&&g.turn===0)setPicked(null);setG(s=>s.phase==='claim'?settle(s,{kind:'pass'},Math.random):s.turn===0?drawTile(s):robotTurn(s,Math.random))},(g.phase==='claim'?1500:g.phase==='draw'?(dealing||/another tile\.$/.test(g.told)?1500:420):g.melds.flat().length&&/^(Pong|Chow|Kong)/.test(g.told)?2000:1100)*speed.pace)
  return()=>window.clearTimeout(t)
 },[g,asked,mine,speed.pace,how.open,dealing])
 const answer=(c:Claim)=>{setPicked(null);setG(settle(g,c,Math.random))}
 const hint=useMemo(()=>help&&mine?bestLets(g.hands[0],g.melds[0].length,shown(g))[0]:undefined,[g,help,mine])
 const ready=useMemo(()=>g.phase==='done'?[]:mine?(picked!==null?waits(g.hands[0].filter(t=>t!==picked),g.melds[0].length):[]):waits(g.hands[0],g.melds[0].length),[g,mine,picked])
 const let_=(t:number)=>{setPicked(null);setG(letGo(g,t))}
 // The tiles of yours that would go with the one on offer stand up. Tap one to take it, if there's only one way.
 const fits=useMemo(()=>{const m=new Map<number,Claim[]>();if(!asked)return m;const k=kindOf(g.last!.tile),add=(t:number,c:Claim)=>m.set(t,[...m.get(t)??[],c]);if(can.pong)for(const t of g.hands[0])if(kindOf(t)===k)add(t,{kind:'pong'});if(can.kong)for(const t of g.hands[0])if(kindOf(t)===k)add(t,{kind:'kong'});for(const c of can.chows)for(const q of c)for(const t of g.hands[0])if(kindOf(t)===kindOf(q))add(t,{kind:'chow',with:c});return m},[g]) // eslint-disable-line react-hooks/exhaustive-deps -- all from g
 const tap=(t:number)=>{
  const ways=fits.get(t);if(asked&&ways?.length===1&&!can.win)return answer(ways[0])
  if(picked===t){if(mine)return let_(t);setPicked(null)}else{setPicked(t);tableSound('pick',sound,{seat:0})}}
 // The tile just drawn waits at the end, apart from the others; tiles you've moved stay where you put them.
 const [order,setOrder]=useState<number[]>([])
 const sorted=mine&&g.drawn!==null?[...g.hands[0].filter(t=>t!==g.drawn),g.drawn]:g.hands[0],kept=order.filter(t=>g.hands[0].includes(t)),hand=kept.length?[...kept,...sorted.filter(t=>!kept.includes(t))]:sorted
 const tapped=(t:Tap)=>{if(typeof t==='object'&&'robot' in t){table.current?.tickle(t.robot);tableSound('hello',sound,{seat:t.robot,bot:BOTS[t.robot]})}}
 const mood=(i:number):RobotMood=>g.phase==='done'?(g.win?.who===i?'happy':g.win?.from===i?'sad':'idle'):g.turn===i&&g.phase!=='claim'?'think':'idle'
 const word=/^(Pong|Chow|Kong|Mahjong)!/.exec(g.told)?.[0],near=nearly(g),note=(i:number)=>talk?.seat===i?talk.text:word&&(g.win?g.win.who===i:g.turn===i)?word:near[i]?'1 to go':null
 // A win has the table to itself for a while (a tap goes on), and then the points are counted.
 const [told,setTold]=useState(0),over=g.phase==='done'&&(!g.win||told===g.hand||calm())
 useEffect(()=>{if(g.phase!=='done'||!g.win)return;const t=window.setTimeout(()=>setTold(g.hand),WIN_SHOW*(speed.fast?.8:1));return()=>window.clearTimeout(t)},[g,speed.fast])
 // What a friend has to say, for a moment.
 const heard=useRef(g),talks=useRef<number[]>([]),[talk,setTalk]=useState<{seat:number;text:string}|null>(null)
 useEffect(()=>{const old=heard.current;heard.current=g;const say=mahjongTalk(old,g);if(!say)return;const a=window.setTimeout(()=>{setTalk(say);tableSound(say.text.endsWith('…')?'call-out':'hello',sound,{seat:say.seat,bot:BOTS[say.seat],call:'ready'})},say.text.endsWith('…')?1000:700),b=window.setTimeout(()=>setTalk(t=>t===say?null:t),3300);talks.current.push(a,b)},[g,sound])
 useEffect(()=>{const all=talks.current;return()=>all.forEach(j=>window.clearTimeout(j))},[])
 const moods=[1,2,3].map(mood).join()
 // The light stays on whoever let a tile go until it's down.
 const {light}=useFollow<Mahjong,never>(g,g.phase==='done'?-1:asked?0:g.turn,(old,x)=>x.last&&x.last!==old.last&&x.ponds.flat().length>old.ponds.flat().length?{who:x.last.by,ms:900*speed.pace}:null)
 // What you've got so far: finished sets (called ones too) and a pair, marked in your hand and counted.
 const made=useMemo(()=>sortOut(g.hands[0]),[g]),inSet=new Set(made.sets.flat()),inPair=new Set(made.pair),sets=Math.min(4,made.sets.length+g.melds[0].length)
 // A set that's just come together hops, and rings.
 const had=useRef(made),[joy,setJoy]=useState<number[]>([])
 useEffect(()=>{const old=had.current;had.current=made;if(old===made||made.sets.length<=old.sets.length||dealing||g.phase==='done')return;const before=new Set(old.sets.map(s=>s.join())),now=made.sets.filter(s=>!before.has(s.join())).flat(),a=window.setTimeout(()=>{setJoy(now);tableSound('saved',sound,{seat:0})},620),b=window.setTimeout(()=>setJoy([]),1700);return()=>{window.clearTimeout(a);window.clearTimeout(b);setJoy([])}},[made]) // eslint-disable-line react-hooks/exhaustive-deps -- once for each change
 // How many tiles you still need, and which would help: with the one you're holding up (or the one pointed out) gone.
 const toGo=useMemo(()=>{if(!help||g.phase==='done')return null;const spare=mine?picked??hint:undefined;if(mine&&spare===undefined)return null;const h=g.hands[0].filter(t=>t!==spare),n=g.melds[0].length;if(h.length!==13-n*3)return null;const d=distance(h,n),seen=counts([...shown(g),...g.hands[0]]);return d<1?null:{need:d+1,kinds:Array.from({length:34},(_,k)=>k).filter(k=>seen[k]<4&&distance([...h,k*4],n)<d).sort((a,b)=>seen[a]-seen[b]||a-b)}},[g,help,mine,picked,hint])
 const gone=useMemo(()=>counts([...shown(g),...g.hands[0]]),[g])
 const rows=typeof matchMedia==='function'&&!matchMedia('(min-width:720px) and (min-height:481px)').matches,laid=hand.join()
 const view=useMemo(()=>{
  const order3=laid.split(',').map(Number)
  const cards:Placed[]=[],open=g.phase==='claim'?g.last?.tile:undefined,add=(t:number,at:Placed['at'],seat:number,i:number,n:number,over=false)=>cards.push({id:t,art:{tile:kindOf(t)},at,seat,i,n,over,/* held up first, so it's seen */leap:at==='pond'||at==='show'?3:undefined})
  g.ponds.forEach((p,s)=>p.forEach((t,i)=>add(t,t===open?'show':'pond',s,i,p.length)))
  g.hands.forEach((h,s)=>{const called=g.melds[s].flatMap(m=>m.tiles.map((t,i)=>({t,over:!!m.hidden&&(i===0||i===3)}))),n=s?h.length+called.length+g.flowers[s].length:called.length+g.flowers[s].length;if(s)h.forEach((t,i)=>add(t,g.win?.who===s?'meld':'rack',s,i,n));else for(const t of h){/* where it is in your hand: one row, or two on a narrow screen */const k=order3.indexOf(t),n=14-g.melds[0].length*3,half=rows&&n>8?Math.ceil(n/2):n;add(t,'mine',0,k%half,half)}called.forEach((c,i)=>add(c.t,'meld',s,(s?h.length:0)+i,n,c.over));g.flowers[s].forEach((t,i)=>add(t,'meld',s,(s?h.length:0)+called.length+i,n))})
  return {active:light,look:look.id,match:picked===null?undefined:kindOf(picked),fresh:g.ponds[g.last?.by??0].at(-1)===g.last?.tile?g.last?.tile:undefined,console:{names:['You',...SEATED.map((_,i)=>who(i+1))],points:g.totals},moods:moods.split(',') as RobotMood[],dir:1 as const,pile:g.wall.length,cards}
 },[g,moods,light,picked,look,laid,rows])
 const out=picked===null?0:shown(g).filter(t=>kindOf(t)===kindOf(picked)).length
 const marks=(t:number)=>({look:(t===g.drawn&&mine?'is-new':'')+(t===hint?' is-hint':'')+(inSet.has(t)?' is-set':inPair.has(t)?' is-two':'')+(fits.has(t)?' is-fit':'')+(joy.includes(t)?' is-joy':'')+(picked!==null&&t!==picked&&kindOf(t)===kindOf(picked)?' is-like':''),say:(t===g.drawn&&mine?', just drawn':'')+(inSet.has(t)?', in a set':inPair.has(t)?', your pair':'')+(fits.has(t)?', goes with the tile on offer':'')+(t===hint?', a good one to let go':'')})
 const prompt=g.phase==='done'?'':asked?(can.win?'That’s your winning tile!':'You can use it! Tap a glowing tile.'):mine?(self.win?'You can win! Tap “Win!”':picked!==null?'Tap it again to let it go.':'Let one go: tap it, or slide it up.'):''
 return <div className={'break-game card-table is-mahjong'+(flat?'':' is-deep')} data-turn={g.turn} data-phase={g.phase==='done'&&!over?'show':g.phase} data-ready={ready.length&&!mine&&g.phase!=='done'?'':undefined} onClick={g.phase==='done'&&!over?()=>setTold(g.hand):undefined} data-asked={asked?'':undefined} data-look={look.id} style={{'--back':look.back,'--deep':look.deep,'--rack1':look.rack[0],'--rack2':look.rack[1],'--back-art':`url(${lookPicture('back',look.id)})`} as CSSProperties}>
  {!flat?<div className="table-wrap"><Table3D ref={table} sound={sound} onTap={tapped} game="tiles" bots={SEATED} view={view} onFail={()=>setFlat(true)} label={i=><RobotTag bot={BOTS[i]} face={mood(i)} active={light===i} note={note(i)}><b className="is-hidden-look" aria-label={g.totals[i]+' points'}>{g.totals[i]}</b></RobotTag>}/></div>
  :<><ul className="robot-row" aria-label="Other players">{[1,2,3].map(i=><RobotSeat key={i} i={BOTS[i]} mood={mood(i)} active={g.turn===i&&g.phase!=='done'} note={note(i)}><span className="robot-score">{g.totals[i]}</span><span className="mah-row">{[...g.melds[i].flatMap(m=>m.tiles),...g.flowers[i]].map(t=><Tile key={t} t={t} small/>)}</span></RobotSeat>)}</ul>
   <div className="mah-ponds" role="group" aria-label="Tiles let go">{g.ponds.flat().map(t=><Tile key={t} t={t} small/>)}</div></>}
  <MahjongCall g={g}/>
  {how.open&&<HowTo game="mahjong" title="How to play KONO Mahjong" onClose={how.close}/>}
  <YourTurn on={!how.open&&light===0&&mine&&g.drawn!==null&&!self.win}/>
  <p className="table-line" role="status"><span>{g.told}</span> {prompt&&<b>{prompt}</b>}</p>
  <section className={'my-seat'+(asked||mine?' is-up':'')+(g.win?.who===0&&!over?' is-won':'')} aria-label="Your tiles">
   {over?<div className="mah-end">
     {g.win?<MahjongWin g={g}/>:<b>Nobody wins this hand</b>}{g.length>1&&<MahjongScores g={g}/>}
     <div className="table-buttons">{g.over?<button type="button" className="is-go" onClick={()=>finish(true)}>See the results</button>:<button type="button" className="is-go" onClick={()=>{setPicked(null);setOrder([]);setG(nextHand(g,Math.random))}}>Next hand</button>}</div></div>
   :<>{!asked&&<header>{hands>1&&<b>Hand {g.hand} of {hands}</b>}<span className="mah-made" role="img" aria-label={sets+' of 4 sets'+(made.pair.length?' and a pair':', no pair yet')}>{[0,1,2,3].map(i=><i key={i} className={i<sets?'is-on':undefined}>{i<sets?'✓':''}</i>)}<small>sets</small><i className={'is-pair'+(made.pair.length?' is-on':'')}>{made.pair.length?'✓':''}</i><small>pair</small></span>{toGo&&<span className="mah-far">{toGo.need} to go</span>}{kept.length>0&&<button type="button" className="mah-help mah-sort" onClick={()=>{setOrder([]);tableSound('wash',sound,{seat:0})}}>Sort</button>}<HowButton onClick={how.show}/><button type="button" className="mah-help" aria-pressed={speed.fast} aria-label="Faster" onClick={speed.flip}>{speed.fast?'⏩':'▶️'}</button><button type="button" className="mah-help" aria-pressed={help} onClick={()=>{setHelp(!help);try{localStorage.setItem(HELP,help?'0':'1')}catch{/* not kept */}}}>💡<span> Hints</span></button></header>}
    {asked?<div className="mah-claim" role="group" aria-label={'Take '+tileName(g.last!.tile)}><Tile t={g.last!.tile}/><div className="table-buttons">{can.win&&<button type="button" className="is-go is-shout" onClick={()=>answer({kind:'win'})}>Win!</button>}{can.pong&&<button type="button" className="is-go is-chow" aria-label="Pong: three the same" onClick={()=>answer({kind:'pong'})}>Pong<span aria-hidden="true">{[0,1,2].map(i=><Tile key={i} t={g.last!.tile} small named={false}/>)}</span></button>}{can.kong&&<button type="button" className="is-go is-chow" aria-label="Kong: all four" onClick={()=>answer({kind:'kong'})}>Kong<span aria-hidden="true">{[0,1,2,3].map(i=><Tile key={i} t={g.last!.tile} small named={false}/>)}</span></button>}{can.chows.map(c=><button type="button" key={c.join()} className="is-go is-chow" aria-label={'Chow with '+tileName(c[0])+' and '+tileName(c[1])} onClick={()=>answer({kind:'chow',with:c})}>Chow<span aria-hidden="true">{[...c,g.last!.tile].sort((a,b)=>a-b).map(t=><Tile key={t} t={t} small named={false}/>)}</span></button>)}<button type="button" className="is-calm" onClick={()=>answer({kind:'pass'})}>No thanks</button></div></div>
    :mine&&(self.win||self.kongs.length>0)&&<div className="table-buttons">{self.win&&<button type="button" className="is-go is-shout" onClick={()=>setG(winOwn(g))}>Win!</button>}{self.kongs.map(k=><button type="button" key={k} className="is-calm" onClick={()=>{setPicked(null);setG(kongOwn(g,k))}}>Kong: {kindName(k)}</button>)}</div>}
    {g.melds[0].length+g.flowers[0].length>0&&<div className="mah-row" role="group" aria-label="Your tiles on the table">{g.melds[0].map((m,i)=><span key={i} className="mah-set">{m.tiles.map(t=><Tile key={t} t={t} small/>)}</span>)}{g.flowers[0].length>0&&<span className="mah-set is-bloom">{g.flowers[0].map(t=><Tile key={t} t={t} small/>)}</span>}</div>}
    <MahjongHand tiles={hand} tidy={!kept.length} room={14-g.melds[0].length*3} mine={mine} marks={marks} picked={picked} sound={sound} dealing={dealing} onTap={tap} onLet={let_} onOrder={setOrder}/>
    {(!asked||ready.length>0)&&<p className="table-tip">{ready.length?<span className="mah-ready"><b>{mine?'Then you’re ready for':'Ready! You win with'}</b>{ready.map(k=><span key={k} className="mah-left"><Tile t={k*4} small/><small>{Math.max(0,4-gone[k])} left</small></span>)}</span>:toGo?<span className="mah-ready is-look"><b>{toGo.need} to go.</b> Look for{toGo.kinds.slice(0,5).map(k=><Tile key={k} t={k*4} small/>)}{toGo.kinds.length>5&&<small aria-label={'and '+(toGo.kinds.length-5)+' more'} role="img">+{toGo.kinds.length-5}</small>}</span>:picked!==null?<>{out?<><b>{out}</b> like it {out===1?'is':'are'} out on the table.</>:'None like it out on the table yet.'}</>:<>Collect <b className="is-set">4 sets</b> of three and <b className="is-two">1 pair</b>.</>}</p>}</>}
  </section>
 </div>
}
