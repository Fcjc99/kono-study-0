import type {CSSProperties} from 'react'
import {canUse,CHARGE,POWERS,type Last,type PowerKind} from '../store/lastCard'

const INK={stroke:'#4a2f27',strokeWidth:2.6,strokeLinecap:'round',strokeLinejoin:'round'} as const
/** What's in a surprise box, drawn. */
export function PowerArt({kind}:{kind:PowerKind}){
 return <svg className="power-art" viewBox="0 0 48 48" aria-hidden="true" {...INK}>
  {kind==='tidy'?<><path d="M31 5L21 27" strokeWidth="5.500"/><path d="M31 5L21 27" stroke="#c98a4e" strokeWidth="2.600"/><path d="M14 25q8-3 14 3l-3 14q-12 2-18-5z" fill="#ffcb57"/><path d="M14 28l-3 9M20 29l-3 11M26 31l-3 9" strokeWidth="1.800"/><path d="M36 30l2 4 4 1-4 2-2 4-1-4-4-2 4-1z" fill="#fff6d8" strokeWidth="1.800"/></>
  :kind==='umbrella'?<><path d="M24 22V38q0 5 5 5t5-5" fill="none"/><path d="M4 25C5 11 15 6 24 6s19 5 20 19q-3-4-6.700 0-3.300-4-6.600 0-3.300-4-6.700 0-3.300-4-6.700 0-3.300-4-6.600 0-3.700-4-6.700 0z" fill="#ff7d8c"/><path d="M17.300 25C17 15 21 8 24 6c3 2 7 9 6.700 19-3.400-4-6.700 0-6.700 0s-3.300-4-6.700 0z" fill="#fff3d2"/><path d="M24 6V3"/></>
  :kind==='paint'?<><path d="M9 20h27l-3 21q-10 3-21 0z" fill="#8fc7ef"/><path d="M8 20C8 9 37 9 37 20" fill="none"/><ellipse cx="22.500" cy="20" rx="14" ry="4.500" fill="#ffcb57"/><path d="M15 23v9q2.500 4 5 0v-5q2-2 4 0v3" fill="#ffcb57"/><path d="M33 17L43 5l3 3-10 11z" fill="#ff7d8c"/></>
  :kind==='gift'?<><path d="M14 7l17-2 3 24-17 2z" fill="#fff3d2"/><path d="M22 13q4-4 5 0 3-3 5 1-1 5-5 7-5-3-5-8z" fill="#ff7d8c" strokeWidth="2"/><path d="M4 34q7-8 14-3l10 1q4 3-1 5h-8 9l11-6q5 0 3 4L29 44H16L5 42z" fill="#ffd9b0"/></>
  :kind==='snow'?<><circle cx="24" cy="26" r="17" fill="#e9f8ff"/><path d="M24 14v24M13.600 20l20.800 12M13.600 32l20.800-12" stroke="#4aa3da" strokeWidth="3.400"/><path d="M21 16l3 3 3-3M21 36l3-3 3 3" stroke="#4aa3da" fill="none"/><path d="M6 8l3 3M42 7l-3 3M24 2v3" /></>
  :<><path d="M24 6a18 18 0 1 1-17 12" fill="none" strokeWidth="9"/><path d="M24 6a18 18 0 1 1-17 12" fill="none" stroke="#7ccf5a" strokeWidth="4.500"/><path d="M26-1v15L15 7z" fill="#7ccf5a"/><path d="M24 15l2.800 5.800 6.200.8-4.600 4.300 1.200 6.200-5.600-3.100-5.600 3.100 1.200-6.200-4.600-4.300 6.200-.8z" fill="#ffcb57"/></>}
 </svg>
}
/** A surprise box that hasn't been opened. Its lid is a part of its own, so it can fly off. */
export const GiftArt=()=><svg className="gift-art" viewBox="0 0 60 60" aria-hidden="true" {...INK}>
 <path d="M10 27h40l-3 27q-17 3-34 0z" fill="#9a78e6"/><path d="M25 27h10v28h-10z" fill="#ffcb57"/><path d="M14 33l1.500 16" stroke="#c7b2f7" strokeWidth="3"/>
 <g className="gift-lid"><path d="M6 17q24-4 48 0v11q-24 3-48 0z" fill="#b39af2"/><path d="M25 15.500h10v13.500h-10z" fill="#ffdc8c"/><path d="M30 15C15 16 12 3 20 3c6 0 9 6 10 12 1-6 4-12 10-12 8 0 5 13-10 12z" fill="#ff8fa0"/><circle cx="30" cy="14" r="3.800" fill="#ffcb57"/><text x="12.500" y="26" fontSize="10" fontWeight="900" fill="#fff" stroke="none">?</text></g>
</svg>

/** Your surprise boxes: tap a closed one to open it, and an open one to use it. */
export default function PowerTray({g,onOpen,onUse}:{g:Last;onOpen:(id:number)=>void;onUse:(id:number)=>void}){
 const p=g.powers;if(!p||g.gone[0])return null
 const mine=p.boxes[0]
 return <div className="power-tray" role="group" aria-label="Surprise boxes">
  {mine.map(b=>b.open?<button type="button" key={b.id+'o'} className={'power-box is-open'+(canUse(g,0,b.kind)?' is-ready':'')} disabled={!canUse(g,0,b.kind)} aria-label={'Use '+POWERS[b.kind].name+': '+POWERS[b.kind].does} title={POWERS[b.kind].does} onClick={()=>onUse(b.id)}><PowerArt kind={b.kind}/><b>{POWERS[b.kind].name}</b></button>
   :<button type="button" key={b.id} className="power-box is-closed" disabled={g.winner!==null} aria-label="Open a surprise box" onClick={()=>onOpen(b.id)}><GiftArt/><b>Open me</b></button>)}
  <span className="power-next" role="img" aria-label={p.charge[0]+' of '+CHARGE+' cards played towards the next surprise box'}><span>{Array.from({length:CHARGE},(_,i)=><i key={i} className={i<p.charge[0]?'is-on':undefined} style={{'--i':i} as CSSProperties}/>)}</span><small>Next box</small></span>
 </div>
}
/** The moment a box opens: it rattles, the lid flies off, and out comes what was inside. */
export const BoxOpening=({kind}:{kind:PowerKind})=><div className="box-opening" aria-hidden="true">
 <span className="box-rays"/><span className="box-body"><GiftArt/></span>
 {Array.from({length:12},(_,i)=><i key={i} style={{'--a':i*30+'deg','--c':['#ffcb57','#ff8fa0','#8fdcff','#a6e07a'][i%4]} as CSSProperties}/>)}
 <span className="box-prize"><PowerArt kind={kind}/><b>{POWERS[kind].name}</b><small>{POWERS[kind].does}</small></span>
</div>
