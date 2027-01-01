import type {CSSProperties} from 'react'
import {ROBOTS} from '../store/cardRobots'
import {KonoFace,RobotFace} from './CardRobots'

/** Who you're playing, for a moment before the cards are dealt (and while the table is being set): you slide in from
 * below, the robots from above, and the two halves pull apart. */
export default function TableIntro({bots,leaving}:{bots:number[];leaving:boolean}){
 return <div className={'table-intro'+(leaving?' is-leaving':'')} aria-hidden="true">
  <div className="intro-them">{bots.map((b,i)=><span key={b} style={{'--i':i} as CSSProperties}><RobotFace i={b} mood="happy"/><b>{ROBOTS[b-1].name}</b></span>)}</div>
  <div className="intro-you"><span style={{'--i':1} as CSSProperties}><KonoFace/><b>You</b></span></div>
  <i className="intro-vs">VS</i>
 </div>
}
