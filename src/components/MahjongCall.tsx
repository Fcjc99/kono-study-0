import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {BOTS,kindOf,sortOut,who,type Mahjong} from '../store/mahjong'
import {KonoFace,RobotFace} from './CardRobots'
import {Feeling} from './TableFaces'
import {Tile} from './MahjongHand'

type Call={key:number;who:number;word:string;/** How a hand was won */how?:string;tiles:number[];taken?:number}
const TONE=['#ffcb57','#ff9f8a','#ff9ccc','#9fdc7a']
const count=(g:Mahjong,i:number)=>g.melds[i].reduce((n,m)=>n+m.tiles.length,0)

/** Pong, Chow, Kong, Tsumo (won with your own tile) and Ron (with someone else's) go across the table, big: who called it, and the tiles coming together. The message line
 * says the same in words. */
export default function MahjongCall({g}:{g:Mahjong}){
 const was=useRef(g),n=useRef(0),[call,setCall]=useState<Call|null>(null)
 useEffect(()=>{
  const old=was.current;was.current=g;if(old===g||g.hand!==old.hand)return
  let c:Omit<Call,'key'>|null=null;const i=[0,1,2,3].find(p=>count(g,p)>count(old,p))
  if(g.win&&!old.win)c={who:g.win.who,word:g.win.from===null?'Tsumo!':'Ron!',how:g.win.from===null?'Won with '+(g.win.who?'their':'your')+' own tile':'Won with '+(g.win.from?who(g.win.from)+'’s':'your')+' tile',tiles:[]}
  else if(i!==undefined){const before=old.melds[i].flatMap(m=>m.tiles),m=g.melds[i].find(m=>m.tiles.some(t=>!before.includes(t)))!;c={who:i,word:(m.kind==='chow'?'Chow':m.kind==='kong'?'Kong':'Pong')+'!',tiles:m.tiles,taken:old.last&&m.tiles.includes(old.last.tile)?old.last.tile:undefined}}
  if(!c)return
  const next={...c,key:++n.current};const jobs=[window.setTimeout(()=>setCall(next),0),window.setTimeout(()=>setCall(x=>x===next?null:x),c.tiles.length?1600:1750)]
  return()=>{window.clearTimeout(jobs[0])}
 },[g])
 if(!call)return null
 return <div key={call.key} className={'mah-call'+(call.tiles.length?'':' is-win')+(call.tiles.length===4?' is-big':'')} style={{'--tone':TONE[call.who]} as CSSProperties} aria-hidden="true">
  <div><span className="call-face">{call.who?<RobotFace i={BOTS[call.who]} mood="happy"/>:<Feeling k="cheer"/>}<small>{who(call.who)}</small></span><b>{call.word}{call.how&&<small>{call.how}</small>}</b>
   {call.tiles.length>0&&<span className="call-tiles">{call.tiles.map((t,i)=><i key={t} className={t===call.taken?'is-taken':undefined} style={{'--i':i} as CSSProperties}><Tile t={t} named={false}/></i>)}</span>}</div>
 </div>
}

/** Where everyone stands after a hand, with what the winner just added. */
export function MahjongScores({g}:{g:Mahjong}){
 const best=Math.max(...g.totals)
 return <ol className="mah-scores" aria-label={'After hand '+g.hand+' of '+g.length}>{g.totals.map((t,i)=>{const first=best>0&&t===best,won=g.win?.who===i?g.win.points:0;return <li key={i} className={first?'is-first':undefined}><span aria-hidden="true">{i?<RobotFace i={BOTS[i]} mood={first?'happy':'idle'}/>:<KonoFace/>}</span><small>{who(i)}</small><strong>{t}</strong>{won>0&&<em>+{won}</em>}</li>})}</ol>
}

/** The hand that won, in its sets and laid down one tile after another, and its points counted up. */
export function MahjongWin({g}:{g:Mahjong}){
 const w=g.win!,hand=g.hands[w.who],s=sortOut(hand),pairs=s.rest.length?[...new Set(hand.map(kindOf))].map(k=>hand.filter(t=>kindOf(t)===k)):null
 const groups=[...g.melds[w.who].map(m=>m.tiles),...(pairs??[...s.sets,s.pair])].filter(x=>x.length),starts=groups.map((_,i)=>groups.slice(0,i).reduce((n,x)=>n+x.length,0))
 return <><b className="mah-won">{w.who===0?'Your winning hand':who(w.who)+'’s winning hand'}</b>
  <div className="mah-row">{groups.map((m,i)=><span key={i} className="mah-set">{m.map((t,j)=><i key={t} className={t===w.tile?'is-last':undefined} style={{'--i':starts[i]+j} as CSSProperties}><Tile t={t} small/></i>)}</span>)}</div>
  <ul className="mah-points">{w.bonuses.map((b,i)=><li key={b.name} style={{'--i':i} as CSSProperties}><span>{b.name}</span><b>+{b.points}</b></li>)}{w.bonuses.length>1&&<li className="is-all" style={{'--i':w.bonuses.length} as CSSProperties}><span>Altogether</span><b>{w.points}</b></li>}</ul></>
}
