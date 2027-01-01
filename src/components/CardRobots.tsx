import type {ReactNode} from 'react'
import {ROBOTS,type RobotMood} from '../store/cardRobots'


/** A friend's face: hair of their own, and eyes and a mouth for their mood. */
export function RobotFace({i,mood}:{i:number;mood:RobotMood}){
 const {skin,hair,body}=ROBOTS[i-1],ink='#3a2420'
 const eye=(x:number)=>mood==='happy'?<path key={x} d={`M${x-4} 35q4-6 8 0`} fill="none" strokeWidth="3"/>
  :mood==='asleep'?<path key={x} d={`M${x-4} 34q4 4 8 0`} fill="none" strokeWidth="3"/>
  :<g key={x}><ellipse cx={x} cy="34" rx="3" ry="4.400" fill={ink} stroke="none"/><circle cx={x+1} cy="32.200" r="1.200" fill="#fff" stroke="none"/>{mood==='sad'&&<path d={x<32?`M${x-5} 27l8-3`:`M${x-3} 24l8 3`} fill="none"/>}</g>
 return <svg className={'card-robot is-'+mood} viewBox="0 0 64 60" aria-hidden="true" stroke={ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
  {i===1&&<><circle cx="13" cy="11" r="8.500" fill={hair}/><circle cx="51" cy="11" r="8.500" fill={hair}/><path d="M11 34C8 12 20 5 32 5s24 7 21 29z" fill={hair}/></>}
  {i===2&&<path d="M11 33C5 22 10 14 14 13 14 7 20 5 23 7 26 1 33 2 35 6 40 2 47 5 46 10 53 11 58 21 53 33z" fill={hair}/>}
  {i===3&&<path d="M8 47C5 15 17 4 32 4s27 11 24 43q-7 4-10 0H18q-3 4-10 0z" fill={hair}/>}
  {i===4&&<path d="M11 40V28H53V40z" fill={hair}/>}
  <circle cx="11.500" cy="35" r="4" fill={skin}/><circle cx="52.500" cy="35" r="4" fill={skin}/>
  <path d="M12 31C12 15 52 15 52 31 52 47 43 55 32 55S12 47 12 31z" fill={skin}/>
  {i===1&&<path d="M12 30C15 16 27 14 32 17c5-3 17-1 20 13C50 11 42 8 32 8S14 11 12 30z" fill={hair}/>}
  {i===2&&<><path d="M12 29q3-7 8-8 1 4 4 1 3 4 7 0 4 4 8 0 3 3 6-1 5 2 7 8C51 11 43 10 32 10S13 11 12 29z" fill={hair}/><path d="M18 41h.1M22 43h.1M42 43h.1M46 41h.1" stroke="#d98a5a" strokeWidth="2"/></>}
  {i===3&&<><path d="M11 31q0-7 2-10 19 6 38 0 2 3 2 10C53 11 44 8 32 8S11 11 11 31z" fill={hair}/><g fill="none" stroke="#e0527e" strokeWidth="2.400"><circle cx="23.500" cy="34" r="7.200"/><circle cx="40.500" cy="34" r="7.200"/><path d="M30.500 33h3"/></g></>}
  {i===4&&<><path d="M11 24C12 8 20 4 32 4s20 4 21 20z" fill={body}/><path d="M9 20q23-6 46 0v7q-23-6-46 0z" fill="#e9f6d8"/><circle cx="32" cy="3.500" r="4" fill="#e9f6d8"/></>}
  <g>{eye(23.500)}{eye(40.500)}</g>
  <path d="M30.500 39.500q1.500 1.500 3 0" fill="none" strokeWidth="2"/>
  <ellipse cx="18" cy="42" rx="3.400" ry="2.200" fill="#ff8f8f" opacity=".55" stroke="none"/><ellipse cx="46" cy="42" rx="3.400" ry="2.200" fill="#ff8f8f" opacity=".55" stroke="none"/>
  {i===4&&<path d="M22 46q5-6 10-2 5-4 10 2-5 3-10 0-5 3-10 0z" fill={hair}/>}
  {mood==='happy'?<path d="M26 46h12q-1 6-6 6t-6-6z" fill="#8d2f34"/>:<path d={mood==='sad'?'M27 50q5-4 10 0':mood==='asleep'?'M30 48q2 2 4 0':'M27 46.500q5 4.500 10 0'} fill="none"/>}
 </svg>
}

/** KONO's face, which stands for you. */
export const KonoFace=()=><svg aria-hidden="true" viewBox="0 0 64 60" stroke="#4a2f27" strokeWidth="2.6" strokeLinecap="round"><path d="M32 6c5-3 8 0 8 3 5-1 8 2 7 6 5 1 7 5 5 9 4 3 4 8 1 11 2 5 0 9-4 10-1 5-5 7-9 6-2 4-6 5-8 3-3 2-7 1-8-3-5 1-8-2-8-6-5-1-6-5-5-10-3-3-3-8 1-11-2-4 0-8 5-9-1-4 2-7 7-6 0-3 3-6 8-3z" fill="#f6d59a"/><path d="M25 27v4M39 27v4M28 37q4 4 8 0" fill="none" strokeWidth="3.4"/><path d="M19 36h.1M45 36h.1" stroke="#ff9fb4" strokeWidth="6"/></svg>

/** A robot at the table: its face, name and what it has. */
export function RobotSeat({i,mood,active,note,children,onPick,pickLabel}:{i:number;mood:RobotMood;active:boolean;note?:string|null;children?:ReactNode;onPick?:()=>void;pickLabel?:string}){
 const inside=<><span className="robot-head"><RobotFace i={i} mood={mood}/>{note&&<em key={note}>{note}</em>}</span><b className="robot-name">{ROBOTS[i-1].name}</b></>
 return <li className={'robot-seat'+(active?' is-up':'')+(onPick?' is-choice':'')}>
  {onPick?<button type="button" className="robot-pick" aria-label={pickLabel} onClick={onPick}>{inside}</button>:<div className="robot-pick">{inside}</div>}
  {children}
 </li>
}
/** A robot's label over its head on the 3D table: its name and what it has, or a button when it can be chosen. */
export function RobotTag({bot,i=bot!,face,badge,active,note,children,onPick,pickLabel}:{/** The robot, when it isn't the one of that seat */bot?:number;/** With their face beside the name, where the table doesn't show them */face?:RobotMood;i?:number;badge?:string;active:boolean;note?:string|null;children?:ReactNode;onPick?:()=>void;pickLabel?:string}){
 const inside=<>{note&&<em key={note}>{note}</em>}<span className={'tag-name'+(face?' has-face':'')}>{face&&<RobotFace i={i} mood={face}/>}{badge&&<i aria-hidden="true">{badge}</i>}{ROBOTS[i-1].name}{active&&'’s turn'}{children}</span></>
 return onPick?<button type="button" className="robot-tag is-choice" aria-label={pickLabel} onClick={onPick}>{inside}</button>:<div className={'robot-tag'+(active?' is-up':'')}>{inside}</div>
}
