import {cardName,faceName,LAMPS,type Card,type Hue} from '../store/lastCard'
import {artOf,type ArtName} from '../store/cardArt'
import CardArt from './CardArt'
import {FACE_ICON,HUE_SIGN} from '../store/cardRobots'

export const Sign=({hue}:{hue:Hue})=><svg className="hue-sign" viewBox="0 0 24 24" aria-hidden="true"><path d={HUE_SIGN[hue]}/></svg>
/** A card in KONO Last Card and Mini Golf: its sign in the corner, and in the middle a number or what it does. */
export default function PlayCard({c,as,named=false}:{c:Pick<Card,'hue'|'face'|'pass'|'dark'|'lamp'>;/** The color a Rainbow stands for now */as?:Hue;named?:boolean}){
 const f=c.face,word=FACE_ICON[f],name=typeof f==='number'?'':faceName(f)
 return <span className={'play-card is-'+(c.hue??'rainbow')+(typeof f==='number'?'':' is-special')+(c.dark?' is-night':'')} data-as={as} role={named?'img':undefined} aria-label={named?cardName({...c,id:0}):undefined}>
  {c.hue&&<i className="corner"><Sign hue={c.hue}/>{typeof f==='number'&&<small>{f}</small>}</i>}
  {c.lamp!==undefined&&<i className={'passing is-lamp is-'+LAMPS[c.lamp].hue}><svg viewBox="0 0 20 24" aria-hidden="true"><path d="M7 4h6M10 4V1M5 7h10l2 9-3 5H6l-3-5z"/></svg></i>}
  {c.pass&&<i className="passing">⇄</i>}
  <b>{typeof f==='number'?f:f==='nap'?<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M26 6A15 15 0 1 0 34 28 13 13 0 0 1 26 6z"/></svg>:f==='turn'?<svg viewBox="0 0 40 40" aria-hidden="true"><path className="line" d="M9 17A12 12 0 0 1 31 15M31 7v9h-9M31 23A12 12 0 0 1 9 25M9 33v-9h9"/></svg>:f==='rainbow'?<svg viewBox="0 0 40 40" aria-hidden="true"><path className="line r1" d="M5 29a15 15 0 0 1 30 0"/><path className="line r2" d="M10 29a10 10 0 0 1 20 0"/><path className="line r3" d="M15 29a5 5 0 0 1 10 0"/></svg>:artOf(f)?<CardArt name={f as ArtName}/>:word}</b>
  {name&&!name.startsWith('+')&&<em>{name}</em>}
 </span>
}
