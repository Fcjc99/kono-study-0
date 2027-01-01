import {useEffect,useRef,type ReactNode} from 'react'
import type {Card} from '../store/lastCard'
import {tileUrl} from './tileArt'
import PlayCard from './PlayCard'
import type {Guide} from './tableFeel'

const C=({f,hue='coral',mark}:{f:Card['face'];hue?:Card['hue'];mark?:'yes'|'no'})=><span className={'how-card'+(mark?' is-'+mark:'')}><PlayCard c={{hue,face:f}}/>{mark&&<i>{mark==='yes'?'✓':'✗'}</i>}</span>
const T=({k}:{k:number})=><span className="mah-tile" style={{backgroundImage:`url(${tileUrl(k)})`}}/>
const S=({n,bad=false}:{n:number;bad?:boolean})=><span className={'how-shell'+(bad?' is-bad':'')}>{n}</span>
const STEPS:Record<Guide,{pic:ReactNode;say:ReactNode}[]>={
 last:[
  {pic:<><C f={5}/><b>←</b><C f={8} mark="yes"/><C f={5} hue="leaf" mark="yes"/><C f={2} hue="sun" mark="no"/></>,say:<>Put down a card of the <b>same color</b> or the <b>same number</b>. The ones you can play glow: tap one, slide it up, or <b>flick it hard for a slam!</b></>},
  {pic:<><C f="nap"/><C f="two" hue="wave"/><C f="turn" hue="leaf"/><C f="rainbow" hue={null}/></>,say:<><b>Nap</b> skips someone. <b>+2</b> makes them pick up. <b>U-turn</b> goes the other way. <b>Rainbow</b> fits anything.</>},
  {pic:<><span className="how-button">Pick up</span><C f={1} hue="sun"/><span className="how-button is-go">Last card!</span></>,say:<>Nothing fits? <b>Pick up.</b> One card left? Tap <b>“Last card!”</b> The first with none wins.</>},
 ],
 golf:[
  {pic:<><C f={9} hue="sun"/><b>→</b><C f={1} hue="leaf"/></>,say:<>Take a card and swap it for one of your six. <b>Low numbers are good.</b></>},
  {pic:<><span className="how-stack"><C f={6} hue="wave"/><C f={6}/></span><b>=</b><span className="how-zero">0</span></>,say:<>Two the same, one above the other, <b>clear the column</b>.</>},
  {pic:<span className="how-zero">⛳ 3</span>,say:<>When someone’s cards are all face up, the hole ends. <b>Lowest after three holes wins.</b></>},
 ],
 seven:[
  {pic:<><S n={4}/><S n={9}/><S n={2}/><b>= 15</b></>,say:<>Turn shells over, one at a time. Their numbers are <b>your points</b>.</>},
  {pic:<><S n={9}/><S n={2}/><S n={9} bad/><b>= 0</b></>,say:<>The <b>same number twice</b> and you lose this round’s points.</>},
  {pic:<><span className="how-button">Stop</span><b>+15 ✓</b></>,say:<><b>Stop any time</b> to keep what you have. Seven different shells is a bonus.</>},
 ],
 mahjong:[
  {pic:<><span className="how-set"><T k={4}/><T k={4}/><T k={4}/></span><span className="how-set"><T k={11}/><T k={12}/><T k={13}/></span></>,say:<>A <b>set</b> is three the same, or three in a row of one kind.</>},
  {pic:<><b>4 ×</b><span className="how-set"><T k={2}/><T k={2}/><T k={2}/></span><b>+</b><span className="how-set is-two"><T k={31}/><T k={31}/></span></>,say:<><b>Four sets and a pair</b> wins. That’s a <b>Tsumo</b> with a tile you drew, and a <b>Ron</b> with one somebody let go of.</>},
  {pic:<><b>+</b><T k={21}/><b>then let go of</b><T k={27}/></>,say:<>Each turn you get a tile and <b>let one go</b>. The 💡 points out one you can spare. Tap it twice, slide it up, or <b>flick it hard for a slam</b>; slide tiles sideways to <b>move them</b>.</>},
  {pic:<><span className="how-button is-go">Pong</span><span className="how-button is-go">Chow</span></>,say:<>Someone lets go of a tile you need? These buttons appear, so you can <b>take it</b>.</>},
  {pic:<><T k={34}/><T k={37}/><T k={39}/><b>+2</b></>,say:<><b>Flowers and seasons</b> are little extras: they go beside your hand, and you get another tile.</>},
 ],
}
/** What a winning mahjong hand can earn on top (the names and points of store/mahjong's `bonuses`), with a picture of each. */
const MORE:[string,number,number[]][]=[['All honors',60,[27,28,31,32]],['All one suit',40,[9,10,11,12]],['One suit and honors',20,[0,1,2,27]],['All Pongs',20,[4,4,4,20]],['Seven pairs',20,[3,3,24,24]],['Dragon Pong',10,[31,31,31]],['Nothing called',10,[]],['The very last tile',10,[]],['All four flowers or seasons',10,[34,35,36,37]],['Drew it yourself',5,[]],['Each Kong',5,[8,8,8,8]],['Each flower',2,[34]]]
export default function HowTo({game,title,extra,onClose}:{game:Guide;title:string;/** What's special about this way to play */extra?:string;onClose:()=>void}){
 const go=useRef<HTMLButtonElement>(null)
 useEffect(()=>go.current?.focus({preventScroll:true}),[])
 return <section className="how-to" aria-label="How to play">
  <div><h3>{title}</h3>
   {extra&&<p className="how-extra">{extra}</p>}
   <ol>{STEPS[game].map((s,i)=><li key={i}><div className="how-pic" aria-hidden="true">{s.pic}</div><p>{s.say}</p></li>)}</ol>
   {game==='mahjong'&&<details className="how-more"><summary>What earns more points</summary><ul>{MORE.map(([name,points,kinds])=><li key={name}><span aria-hidden="true">{kinds.map((k,i)=><T key={i} k={k}/>)}</span><b>{name}</b><strong>+{points}</strong></li>)}</ul></details>}
   <button ref={go} type="button" className="is-go how-done" onClick={onClose}>Got it, let’s play</button></div>
 </section>
}
/** The "?" that brings it back. */
export const HowButton=({onClick}:{onClick:()=>void})=><button type="button" className="strip-help" aria-label="How to play" onClick={onClick}>?</button>
