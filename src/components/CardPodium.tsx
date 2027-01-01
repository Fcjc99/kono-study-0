import type {CSSProperties} from 'react'
import {ROBOTS} from '../store/cardRobots'
import {KonoFace,RobotFace} from './CardRobots'

/** How a game at the card tables came out: the first three on a podium, everyone else beside it. */
export default function CardPodium({table}:{table:{name:string;total:number}[]}){
 const even=table.every(x=>x.total===table[0].total)
 return <ol className={'card-podium'+(even?' is-even':'')} aria-label="Final scores">{table.map((x,i)=>{const bot=ROBOTS.findIndex(r=>r.name===x.name)+1;return <li key={x.name} className={(x.name==='You'?'is-you':'')+(!even&&i<3?' is-top is-'+(i+1):'')} style={{'--i':i} as CSSProperties}>
  <i aria-hidden="true">{bot?<RobotFace i={bot} mood={even||i>0?'idle':'happy'}/>:<KonoFace/>}{!even&&i===0&&<svg viewBox="0 0 48 30" className="podium-crown"><path d="M4 27 2 8l11 8L24 3l11 13 11-8-2 19z" fill="#ffcb57" stroke="#4a2f27" strokeWidth="3" strokeLinejoin="round"/><circle cx="24" cy="19" r="3.400" fill="#ff7d78"/></svg>}</i>
  <span>{x.name}</span><b>{x.total}</b>{!even&&i<3&&<em aria-hidden="true">{i+1}</em>}</li>})}</ol>
}
