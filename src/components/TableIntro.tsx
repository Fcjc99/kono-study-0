import type {CSSProperties} from 'react'
import {ROBOTS} from '../store/cardRobots'
import {RobotFace} from './CardRobots'

/** Who you're playing, for a moment before the cards are dealt (and while the table is being set): you slide in from
 * below, the robots from above, and the two halves pull apart. */
export default function TableIntro({bots,leaving}:{bots:number[];leaving:boolean}){
 return <div className={'table-intro'+(leaving?' is-leaving':'')} aria-hidden="true">
  <div className="intro-them">{bots.map((b,i)=><span key={b} style={{'--i':i} as CSSProperties}><RobotFace i={b} mood="happy"/><b>{ROBOTS[b-1].name}</b></span>)}</div>
  <div className="intro-you"><span style={{'--i':1} as CSSProperties}><svg viewBox="0 0 64 60" stroke="#4a2f27" strokeWidth="2.6" strokeLinecap="round"><path d="M32 6c5-3 8 0 8 3 5-1 8 2 7 6 5 1 7 5 5 9 4 3 4 8 1 11 2 5 0 9-4 10-1 5-5 7-9 6-2 4-6 5-8 3-3 2-7 1-8-3-5 1-8-2-8-6-5-1-6-5-5-10-3-3-3-8 1-11-2-4 0-8 5-9-1-4 2-7 7-6 0-3 3-6 8-3z" fill="#f6d59a"/><path d="M25 27v4M39 27v4M28 37q4 4 8 0" fill="none" strokeWidth="3.4"/><path d="M19 36h.1M45 36h.1" stroke="#ff9fb4" strokeWidth="6"/></svg><b>You</b></span></div>
  <i className="intro-vs">VS</i>
 </div>
}
