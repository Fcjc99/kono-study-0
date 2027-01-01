import type {ReactNode} from 'react'
import {ROBOTS,type RobotMood} from '../store/cardRobots'


/** A robot's face: an antenna, a screen with eyes for its mood, and its own shape of head. */
export function RobotFace({i,mood}:{i:number;mood:RobotMood}){
 const b=ROBOTS[i-1],ink='#4a2f27'
 const eye=(x:number)=>mood==='happy'?<path d={`M${x-4} 33q4-6 8 0`} fill="none" stroke="#bff6ff" strokeWidth="3"/>
  :mood==='sad'?<path d={`M${x-3.500} 28l7 7m0-7l-7 7`} stroke="#ffc1b0" strokeWidth="3"/>
  :mood==='asleep'?<path d={`M${x-4} 32h8`} stroke="#bff6ff" strokeWidth="3"/>
  :<circle cx={x} cy="31" r="4" fill="#bff6ff"/>
 return <svg className={'card-robot is-'+mood} viewBox="0 0 64 60" aria-hidden="true" stroke={ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
  <g className="robot-antenna">{i===3?<><path d="M22 14L18 5M42 14L46 5"/><circle cx="18" cy="4.500" r="3" fill="#ffcb57"/><circle cx="46" cy="4.500" r="3" fill="#ffcb57"/></>:<><path d="M32 14V6"/><circle cx="32" cy="5" r="3.600" fill={mood==='think'?'#ffe65c':'#ffcb57'}/></>}</g>
  <path d="M7 27h-3v10h3M57 27h3v10h-3" fill={b.dark}/>
  {i===1?<rect x="8" y="13" width="48" height="40" rx="12" fill={b.body}/>:i===2?<path d="M12 13H52L57 53H7Z" fill={b.body}/>:i===3?<circle cx="32" cy="33" r="23" fill={b.body}/>:<path d="M8 53V30C8 8 56 8 56 30V53Z" fill={b.body}/>}
  <rect x="14" y="21" width="36" height="20" rx="8" fill="#2b3a55"/>
  <g className="robot-eyes" stroke="none">{eye(24)}{eye(40)}</g>
  <path d={mood==='sad'?'M27 49q5-4 10 0':'M27 47q5 4 10 0'} fill="none"/>
 </svg>
}

/** A robot at the table: its face, name and what it has. */
export function RobotSeat({i,mood,active,note,children,onPick,pickLabel}:{i:number;mood:RobotMood;active:boolean;note?:string|null;children?:ReactNode;onPick?:()=>void;pickLabel?:string}){
 const inside=<><span className="robot-head"><RobotFace i={i} mood={mood}/>{note&&<em key={note}>{note}</em>}</span><b className="robot-name">{ROBOTS[i-1].name}</b></>
 return <li className={'robot-seat'+(active?' is-up':'')+(onPick?' is-choice':'')}>
  {onPick?<button type="button" className="robot-pick" aria-label={pickLabel} onClick={onPick}>{inside}</button>:<div className="robot-pick">{inside}</div>}
  {children}
 </li>
}
/** A robot's label over its head on the 3D table: its name and what it has, or a button when it can be chosen. */
export function RobotTag({bot,i=bot!,badge,active,note,children,onPick,pickLabel}:{/** The robot, when it isn't the one of that seat */bot?:number;i?:number;badge?:string;active:boolean;note?:string|null;children?:ReactNode;onPick?:()=>void;pickLabel?:string}){
 const inside=<>{note&&<em key={note}>{note}</em>}<span className="tag-name">{badge&&<i aria-hidden="true">{badge}</i>}{ROBOTS[i-1].name}{children}</span></>
 return onPick?<button type="button" className="robot-tag is-choice" aria-label={pickLabel} onClick={onPick}>{inside}</button>:<div className={'robot-tag'+(active?' is-up':'')}>{inside}</div>
}
