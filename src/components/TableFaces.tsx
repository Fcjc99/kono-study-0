import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {ROBOTS,type RobotMood} from '../store/cardRobots'
import {tableSound} from '../tableSounds'
import {RobotFace} from './CardRobots'

export type Face='cheer'|'laugh'|'wow'|'sad'|'luck'
/** What a friend says back, and how they look saying it. */
export type Reply={seat:number;text:string;mood:RobotMood;side:'left'|'mid'|'right'}
const FACES:{k:Face;say:string;back:[string,RobotMood][];voice:'glad'|'aww'|'hello'}[]=[
 {k:'cheer',say:'Nice one!',back:[['Thank you!','happy'],['Hehe!','happy'],['You too!','happy']],voice:'glad'},
 {k:'laugh',say:'Ha ha!',back:[['So silly!','happy'],['Ha ha ha!','happy'],['What a game!','happy']],voice:'glad'},
 {k:'wow',say:'Wow!',back:[['I know!','happy'],['Did you see?','happy'],['Oooh!','idle']],voice:'hello'},
 {k:'sad',say:'Oh no!',back:[['You can do it!','happy'],['Poor you!','sad'],['Next time!','happy']],voice:'aww'},
 {k:'luck',say:'Good luck!',back:[['Good luck!','happy'],['Have fun!','happy'],['Let’s go!','happy']],voice:'hello'},
]
const WOOL='M32 6c5-3 8 0 8 3 5-1 8 2 7 6 5 1 7 5 5 9 4 3 4 8 1 11 2 5 0 9-4 10-1 5-5 7-9 6-2 4-6 5-8 3-3 2-7 1-8-3-5 1-8-2-8-6-5-1-6-5-5-10-3-3-3-8 1-11-2-4 0-8 5-9-1-4 2-7 7-6 0-3 3-6 8-3z'
/** KONO, feeling it. */
export function Feeling({k}:{k:Face}){
 const line={fill:'none',strokeWidth:3.2}
 return <svg viewBox="-4 -2 72 66" aria-hidden="true" stroke="#4a2f27" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
  <path d={WOOL} fill="#f6d59a"/><path d="M17 20q5-7 13-8" fill="none" stroke="#fff3d2" strokeWidth="3.4" opacity=".8"/>
  <path d="M17.500 37h.1M46.500 37h.1" stroke="#ff9fb4" strokeWidth="6.500"/>
  {k==='cheer'?<><path d="M20 30q4-6 8 0M36 30q4-6 8 0" {...line}/><path d="M25 37h14q-1 9-7 9t-7-9z" fill="#9c3b3b"/><path d="M28.500 43.500q3.500-3 7 0" fill="#ff9fb4" stroke="none"/></>
  :k==='laugh'?<><path d="M20 26l7 4-7 4M44 26l-7 4 7 4" {...line}/><path d="M23 37h18q-1 12-9 12t-9-12z" fill="#9c3b3b"/><path d="M27 45.500q5-4 10 0-2 3-5 3t-5-3z" fill="#ff9fb4" stroke="none"/><path d="M13 33q-5 5-2 8 4 1 4-3zM51 33q5 5 2 8-4 1-4-3z" fill="#8fdcff" strokeWidth="1.800"/></>
  :k==='wow'?<><circle cx="24" cy="29" r="5.500" fill="#fff"/><circle cx="40" cy="29" r="5.500" fill="#fff"/><path d="M24 29h.1M40 29h.1" strokeWidth="5.500"/><path d="M20 19q3-3 7-2M44 19q-3-3-7-2" {...line} strokeWidth="2.600"/><ellipse cx="32" cy="43" rx="4" ry="5.500" fill="#9c3b3b"/></>
  :k==='sad'?<><path d="M19 25l8-3M45 25l-8-3" {...line} strokeWidth="2.800"/><path d="M24 30v3M40 30v3" {...line} strokeWidth="4.400"/><path d="M27 45q5-6 10 0" {...line}/><path d="M43 36q-4 6 0 8 4-2 0-8z" fill="#8fdcff" strokeWidth="1.800"/></>
  :<><path d="M24 27v5" {...line} strokeWidth="4.400"/><path d="M36 30q4-5 8 0" {...line}/><path d="M26 39q7 6 12 0" {...line}/><path d="M52 50q-9-5-6-10 3-3 6 1 3-4 6-1 3 5-6 10z" fill="#ff7d9c" strokeWidth="2.200"/></>}
 </svg>
}
/** What flies off each feeling (drawn 20 wide). */
const BIT:Record<Face,[string,string]>={
 cheer:['M10 1l2.700 5.800 6.300.700-4.700 4.300 1.300 6.200L10 14.900 4.400 18l1.300-6.200L1 7.500l6.300-.7z','#ffcb57'],
 laugh:['M5 17V5l11-3v12M5 17a2.600 2.300 0 1 1-.1-.1M16 14a2.600 2.300 0 1 1-.1-.1','#ff9ec4'],
 wow:['M8 2h5l-1.200 10H9.200zM10.500 15v2.500','#ffe07a'],
 sad:['M10 2q-7 9-5 13 5 5 10 0 2-4-5-13z','#8fdcff'],
 luck:['M10 17Q-1 10 4 4q4-3 6 2 2-5 6-2 5 6-6 13z','#ff7d9c'],
}

/** Say something to the table with a face, and somebody answers. Only for fun: it changes nothing in the game. */
export default function TableFaces({bots,sound,onReply,onHop}:{bots:number[];sound:boolean;onReply:(r:Omit<Reply,'side'>|null)=>void;onHop:(seat:number)=>void}){
 const [open,setOpen]=useState(false),[said,setSaid]=useState<{k:Face;n:number}|null>(null),[heard,setHeard]=useState(''),n=useRef(0),jobs=useRef<number[]>([])
 useEffect(()=>{const q=jobs;return()=>{for(const j of q.current)window.clearTimeout(j)}},[])
 const say=(f:typeof FACES[number])=>{
  for(const j of jobs.current)window.clearTimeout(j)
  const k=++n.current,seat=(k-1)%bots.length+1,[text,mood]=f.back[(k+Math.floor(k/3))%f.back.length]
  setOpen(false);setSaid({k:f.k,n:k});setHeard('You: '+f.say);onReply(null);tableSound('pick',sound,{seat:0})
  jobs.current=[window.setTimeout(()=>{onReply({seat,text,mood});onHop(seat);setHeard(ROBOTS[bots[seat-1]-1].name+': '+text);tableSound(f.voice,sound,{seat,bot:bots[seat-1]})},1050),window.setTimeout(()=>setSaid(null),2100),window.setTimeout(()=>onReply(null),3200)]
 }
 return <div className={'table-faces'+(open?' is-open':'')} onKeyDown={e=>{if(open&&e.key==='Escape'){e.stopPropagation();setOpen(false)}}}>
  {open&&<div className="face-row" role="group" aria-label="Say something">{FACES.map((f,i)=><button type="button" key={f.k} aria-label={f.say} style={{'--i':i} as CSSProperties} onClick={()=>say(f)}><Feeling k={f.k}/></button>)}</div>}
  <button type="button" className="face-open" aria-expanded={open} aria-label={open?'Never mind':'Say something'} onClick={()=>setOpen(!open)}>{open?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#4a2f27" strokeWidth="3.400" strokeLinecap="round"/></svg>:<Feeling k="cheer"/>}</button>
  {said&&<div key={said.n} className={'face-said is-'+said.k} aria-hidden="true"><Feeling k={said.k}/><b>{FACES.find(f=>f.k===said.k)!.say}</b>{Array.from({length:9},(_,i)=><svg key={i} className="face-bit" viewBox="-1 -1 22 22" style={{'--a':i*40-170+(i%3)*9+'deg','--r':(74+i%4*17)+'px','--d':i%3*50+'ms'} as CSSProperties}><path d={BIT[said.k][0]} fill={BIT[said.k][1]} stroke="#4a2f27" strokeWidth="1.800" strokeLinejoin="round"/></svg>)}</div>}
  <p className="is-hidden-look" role="status">{heard}</p>
 </div>
}
/** What a friend says: under their name with their face, or in place of their name when you can see them. */
export const FriendSays=({r,bot,face}:{r:Reply;bot:number;face:boolean})=><span className={'friend-says '+'at-'+r.side+(face?'':' is-over')} aria-hidden="true">{face&&<RobotFace i={bot} mood={r.mood}/>}<b>{r.text}</b></span>
