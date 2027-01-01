import {useState,type CSSProperties,type ReactNode} from 'react'
import {THROWS,readThrow,saveThrow,type ThrowId} from './throwLook'
import './card-games.css'

const INK='#4a2f27',STAR='M16 3l3.600 8.400 9.100.9-6.900 6 2.100 8.900L16 22.500l-7.900 4.700 2.100-8.900-6.900-6 9.100-.9z'
const PETAL='M16 15C9 11 10 4 14.500 3L16 5.200 17.500 3C22 4 23 11 16 15z'
/** Each drawn 32 wide. */
const ART:Record<ThrowId,ReactNode>={
 stars:<><path d={STAR} fill="#ffcb57"/><path d="M12.500 13.500l2-4.500" stroke="#fff3cf" strokeWidth="2.400"/></>,
 flame:<><path d="M16 29C7 29 5 20 9.500 14c.5 2.500 2 3.500 3 3C11 11 14 5 19 3c-.5 5 7.500 8 7.500 16C26.500 25 22 29 16 29z" fill="#ff8040"/><path d="M16.500 29c-5 0-6.500-5-3.500-8.500.5 1.500 1.500 2 2.500 1.500-.5-3 1-5 3-6.500 0 3.500 3.500 4.500 3.500 8.500 0 3-2.500 5-5.500 5z" fill="#ffd34d" stroke="none"/></>,
 frost:<g fill="none" strokeWidth="6">{[0,60,120].map(a=><path key={a} transform={`rotate(${a} 16 16)`} d="M16 4v24M12.500 6.500L16 10l3.500-3.500M12.500 25.500L16 22l3.500 3.500"/>)}<g stroke="#a8ecff" strokeWidth="2.600">{[0,60,120].map(a=><path key={a} transform={`rotate(${a} 16 16)`} d="M16 4v24M12.500 6.500L16 10l3.500-3.500M12.500 25.500L16 22l3.500 3.500"/>)}</g></g>,
 petals:<>{[0,72,144,216,288].map(a=><path key={a} transform={`rotate(${a} 16 16)`} d={PETAL} fill="#ffb3d1"/>)}<circle cx="16" cy="16" r="3.200" fill="#ffdc6b"/></>,
 bubbles:<><circle cx="13" cy="18.500" r="9.500" fill="#9be4ff"/><circle cx="24.500" cy="8.500" r="5" fill="#c9f2ff"/><path d="M8 16.500q1-3.500 4-4.500M22.500 7.500l1.200-1" stroke="#fff" strokeWidth="2.600" fill="none"/></>,
 bolt:<path d="M19 2.500L6.500 18h7L11.500 29.500 25.500 13h-7.500z" fill="#ffe14d"/>,
 hearts:<><path d="M16 28C3 19.500 2.500 11 7.500 7c3.500-2.500 7.500-.5 8.500 3.500C17 6.500 21 4.500 24.500 7c5 4 4.500 12.500-8.500 21z" fill="#ff7d9c"/><path d="M8 13.500q0-3 2.500-3.500" stroke="#ffd3de" strokeWidth="2.600" fill="none"/></>,
 rainbow:<g fill="none" strokeWidth="14.500"><path d="M7 24a9 9 0 0 1 18 0"/><g strokeWidth="3.600"><path d="M3.500 24a12.500 12.500 0 0 1 25 0" stroke="#ff7d78"/><path d="M7 24a9 9 0 0 1 18 0" stroke="#ffcb3d"/><path d="M10.500 24a5.500 5.500 0 0 1 11 0" stroke="#55b4f0"/></g></g>,
}
/** How what you throw looks, on a card game's start card. */
export default function ThrowStyles(){
 const [id,setId]=useState(readThrow),[tries,setTries]=useState(0)
 return <div className="throw-pick"><p>Your throw: <b>{THROWS.find(t=>t.id===id)!.name}</b></p><div role="group" aria-label="Your throw">{THROWS.map(t=><button type="button" key={t.id} aria-label={t.name} aria-pressed={t.id===id} onClick={()=>{setId(t.id);setTries(tries+1);saveThrow(t.id)}}><svg viewBox="0 0 32 32" aria-hidden="true" stroke={INK} strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round">{ART[t.id]}</svg>{tries>0&&t.id===id&&<span key={tries} className="throw-try" aria-hidden="true">{[0,1,2,3,4,5,6].map(i=><svg key={i} viewBox="0 0 32 32" stroke={INK} strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" style={{'--a':-165+i*25+'deg','--r':44+i%3*14+'px'} as CSSProperties}>{ART[t.id]}</svg>)}</span>}</button>)}</div></div>
}
