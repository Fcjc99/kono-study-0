import type {ReactNode} from 'react'
import {CROPS,type Bug,type Fish,type WildId} from '../../store/islandLife'

/** Little pictures for the bag and the journal, in the island's brown ink. */
const INK='#7a4130',hex=(n:number)=>'#'+n.toString(16).padStart(6,'0')
const Pic=({children,dim=false,size=44}:{children:ReactNode;dim?:boolean;size?:number})=><svg className={'w3-pic'+(dim?' is-dim':'')} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" fill="none">{children}</svg>
const G='#8fb551'
const ITEM:Record<string,ReactNode>={
 radish:<><path d="M24 18c-3-7-10-9-13-8 1 5 6 9 13 8zM24 18c3-7 10-9 13-8-1 5-6 9-13 8zM24 18V7" fill={G}/><path d="M24 17c-9 0-12 6-10 12 2 7 8 9 10 15 2-6 8-8 10-15 2-6-1-12-10-12z" fill="#e8527a"/><path d="M19 23c-1 2-1 4 0 6" stroke="#fff"/></>,
 strawberry:<><path d="M24 15c-11-3-16 4-13 13 2 7 8 13 13 15 5-2 11-8 13-15 3-9-2-16-13-13z" fill="#e2434c"/><path d="M24 16c-5 2-9 1-11-3 4-2 7-2 11 0 4-2 7-2 11 0-2 4-6 5-11 3zM24 13V7" fill={G}/><path d="M18 24v2M24 28v2M30 24v2M20 33v2M28 33v2" stroke="#ffe9a8"/></>,
 tomato:<><circle cx="24" cy="28" r="14.5" fill="#e2503c"/><path d="M24 17c-4 3-8 3-11 0 4-3 7-3 11-1 4-2 7-2 11 1-3 3-7 3-11 0zM24 16V9" fill={G}/><path d="M15 27c0-3 1-5 3-6" stroke="#ffc2b0"/></>,
 sunflower:<><path d="M24 30v14M24 40c-4 0-7-2-8-5 5-1 8 1 8 5z" fill={G}/>{Array.from({length:10},(_,i)=><ellipse key={i} cx="24" cy="8.5" rx="4" ry="6" fill="#ffc93c" transform={`rotate(${i*36} 24 19)`}/>)}<circle cx="24" cy="19" r="7" fill="#7a4a2c"/></>,
 carrot:<><path d="M24 16c-6-4-8-9-7-12 4 1 6 4 7 8 1-4 3-7 7-8 1 3-1 8-7 12z" fill={G}/><path d="M15 18c5-5 13-5 18 0 0 9-5 20-9 26-4-6-9-17-9-26z" fill="#f2893a"/><path d="M17 23h6M31 28h-5M20 33h4"/></>,
 blueberry:<><path d="M24 14c-7 1-12-2-13-7 6-2 12 1 13 7z" fill={G}/><circle cx="16" cy="26" r="9" fill="#7f98e6"/><circle cx="32" cy="24" r="9" fill="#5a76cf"/><circle cx="25" cy="35" r="9" fill="#6b87dc"/><path d="m22 34 3 2 3-2M30 22l2 2 3-1M13 25l3 1 2-2"/></>,
 corn:<><path d="M24 5c6 0 9 8 9 18s-4 18-9 18-9-8-9-18 3-18 9-18z" fill="#ffd152"/><path d="M18 14h12M16 20h16M16 26h16M21 8v28M27 8v28" stroke="#d99a2e" strokeWidth="1.6"/><path d="M24 44C12 42 8 32 9 21c6 3 11 10 15 23zM24 44c12-2 16-12 15-23-6 3-11 10-15 23z" fill={G}/></>,
 pumpkin:<><path d="M24 15c-3-6 1-8 5-9" stroke="#7d8a45" strokeWidth="4"/><ellipse cx="13" cy="28" rx="8" ry="12" fill="#e58a3a"/><ellipse cx="35" cy="28" rx="8" ry="12" fill="#e58a3a"/><ellipse cx="24" cy="28" rx="9" ry="14" fill="#f09a48"/></>,
 moonmelon:<><path d="M24 11c1-4 4-5 7-5" stroke="#5f9a86" strokeWidth="3"/><circle cx="24" cy="28" r="15.5" fill="#b7d5f2"/><path d="M24 12.500c-7 8-7 23 0 31M24 12.500c7 8 7 23 0 31M24 12.500c-13 6-15 20-8 28M24 12.500c13 6 15 20 8 28" stroke="#7f9fd8"/><path d="M12 24c1-4 3-6 5-7" stroke="#fff"/></>,
 wood:<><path d="M8 20 32 9l8 11-24 13z" fill="#c98842"/><ellipse cx="12" cy="27" rx="6.5" ry="8" transform="rotate(-30 12 27)" fill="#f0cd96"/><path d="M9.5 26c1-2 4-2 4 1M14 33l24-12v8L18 40z" fill="#a9682f"/></>,
 stone:<><path d="M8 33 13 18l12-6 12 7 4 14-8 7H14z" fill="#cbbfb6"/><path d="m13 18 9 6 15-5M22 24l-2 16" /><path d="m17 17 6-3" stroke="#fff"/></>,
 stardust:<><path d="m24 6 5 12 13 1-10 8 4 13-12-7-12 7 4-13L6 19l13-1z" fill="#ffd95e"/><path d="M41 7v5M38.5 9.500h5M8 8v4M6 10h4" stroke="#e9a23a"/></>,
}
/** A puffbell in its own colour */
const Bell=({c,star}:{c:number;star?:boolean})=><><path d="M24 22v23M24 38c-6 0-9-3-10-7 6 0 9 2 10 7zM24 41c5 0 8-2 9-6-5 0-8 2-9 6z" fill={G}/>{[0,1,2,3,4,5].map(i=><circle key={i} cx={24+Math.cos(i*Math.PI/3)*8} cy={16+Math.sin(i*Math.PI/3)*8} r="6.5" fill={hex(c)}/>)}<circle cx="24" cy="16" r="8" fill={hex(c)} stroke="none"/><circle cx="24" cy="16" r="4" fill="#ffd152"/>{star&&<path d="M40 6v6M37 9h6M8 26v4M6 28h4" stroke="#e9a23a"/>}</>
export const ItemPic=({id,size,dim}:{id:string;size?:number;dim?:boolean})=><Pic size={size} dim={dim}>{ITEM[id]??(b=>b?.color!==undefined?<Bell c={b.color} star={id==='bell-starlit'}/>:ITEM.stone)(CROPS.find(c=>c.id===id))}</Pic>

export function FishPic({fish,dim}:{fish:Fish;dim?:boolean}){
 const [a,b,c]=fish.colors.map(hex),eye=(x:number,y:number)=><><circle cx={x} cy={y} r="2.2" fill="#2a2030" stroke="none"/><circle cx={x+.7} cy={y-.8} r=".8" fill="#fff" stroke="none"/></>
 return <Pic dim={dim} size={56}>{{
  slim:<><path d="M37 24 46 15v18z" fill={c}/><path d="M18 15c3-5 8-6 12-5l-1 6z" fill={c}/><path d="M4 25c6-12 24-14 34-1-10 12-28 12-34 1z" fill={a}/><path d="M5 26c8 6 22 7 31 0-9 9-26 9-31 0z" fill={b} stroke="none"/><path d="M22 26c2 4 6 5 8 4" fill={c}/>{eye(12,22)}{fish.id==='pinstripe'&&<path d="M20 15v18M26 15v17M32 18v12" stroke={c}/>}{fish.id==='frostfin'&&<path d="M17 14c-2 7-2 13 0 19" stroke="#e2574c" strokeWidth="5"/>}{fish.id==='wishfish'&&<path d="M23 20h.1M29 22h.1M20 26h.1" stroke={b} strokeWidth="4"/>}</>,
  round:<><path d="M37 25 46 17v17z" fill={c}/><path d="M18 9c5-5 11-4 14 0z" fill={c}/><circle cx="23" cy="25" r="16.5" fill={a}/><path d="M8 30c7 9 23 9 30 0-4 15-26 15-30 0z" fill={b} stroke="none"/><path d="M25 27c3 5 7 5 9 3" fill={c}/>{eye(14,21)}<path d="M8 27c2 1 4 1 5 0"/></>,
  flat:<><path d="M40 27l7-5v11z" fill={c}/><path d="M4 29c5-13 28-15 38-1-9 11-33 12-38 1z" fill={a}/><path d="M8 32c8 5 24 5 31-2" stroke={c} strokeWidth="4"/>{eye(13,21)}{eye(20,19)}<path d="M23 28h.1M30 26h.1M17 30h.1" stroke={c} strokeWidth="4"/></>,
  long:<><path d="M5 16c8-6 14 0 13 8s8 12 14 6 10-6 13 0" stroke={INK} strokeWidth="11"/><path d="M5 16c8-6 14 0 13 8s8 12 14 6 10-6 13 0" stroke={a} strokeWidth="7"/><path d="M6 17c8-5 11 1 10 8s9 13 17 7" stroke={b} strokeWidth="2"/>{eye(8,14)}</>,
  jelly:<><path d="M8 25C8 5 40 5 40 25c-4 4-6-1-9 1s-5-2-7 0-5-2-7 0-6 2-9-1z" fill={a}/><path d="M14 28c-3 6 2 8-1 14M22 28c-3 6 2 9 0 15M30 28c-3 6 2 8 0 14M36 27c-1 5 2 6 0 11" stroke={c}/><path d="M15 15c2-3 5-4 8-4" stroke={b}/>{eye(19,20)}{eye(29,20)}</>,
  crab:<><path d="M10 34 5 40M14 37l-3 6M38 34l5 6M34 37l3 6M18 16l-2-6M30 16l2-6"/><path d="M8 22C3 18 4 11 9 9c0 4 4 5 5 8M40 22c5-4 4-11-1-13 0 4-4 5-5 8" fill={a}/><path d="M7 28c0-9 8-13 17-13s17 4 17 13-34 13-34 0z" fill={a}/><path d="M17 31c4 3 10 3 14 0" />{eye(16,9)}{eye(32,9)}</>,
  horse:<><path d="M20 8c8-3 14 3 12 10-1 5-7 6-7 12s6 7 5 12c-1 4-8 4-8 0 0-2 3-3 4-1" fill={a}/><path d="M20 8c-5 2-6 6-9 9l2 3c5-1 8-1 10-4 1 6-7 10-5 19 1 6 7 9 11 6" fill={a}/><path d="M20 24c-1 4-1 8 2 11" stroke={b}/><path d="m31 11 5-2-2 5 4 1-5 3" fill={c}/>{eye(21,13)}</>,
 }[fish.shape]}</Pic>
}

export function BugPic({bug,dim}:{bug:Bug;dim?:boolean}){
 const a=hex(bug.colors[0]),b=hex(bug.colors[1])
 return <Pic dim={dim} size={56}>{{
  flutter:<><path d="M24 24C14 4 2 8 5 19c1 5 8 7 19 5zM24 24C34 4 46 8 43 19c-1 5-8 7-19 5z" fill={a}/><path d="M24 25c-12 0-17 6-13 12 4 5 11 0 13-12zM24 25c12 0 17 6 13 12-4 5-11 0-13-12z" fill={a}/><circle cx="12" cy="17" r="3" fill="#fff8e8"/><circle cx="36" cy="17" r="3" fill="#fff8e8"/><path d="M24 17v19" stroke={b} strokeWidth="4.5"/><path d="M23 16c-1-5-4-7-6-7M25 16c1-5 4-7 6-7"/></>,
  beetle:<><path d="M10 22 4 19M9 29H3M12 36l-5 4M38 22l6-3M39 29h6M36 36l5 4M20 12l-3-6M28 12l3-6"/><path d="M15 17c1-7 17-7 18 0z" fill={b}/><path d="M24 16c-12 0-15 9-13 16 2 8 8 11 13 11s11-3 13-11c2-7-1-16-13-16z" fill={a}/><path d="M24 16v27"/>{bug.id==='polka'&&<path d="M18 24h.1M30 24h.1M17 33h.1M31 33h.1" stroke={b} strokeWidth="6"/>}</>,
  glow:<><circle cx="24" cy="31" r="15" fill="#fff3b0" stroke="none"/><path d="M22 14c-10-6-18 2-12 9 4 3 9 0 12-9zM26 14c10-6 18 2 12 9-4 3-9 0-12-9z" fill="#fff8e8"/><path d="M18 14c0-7 12-7 12 0v8H18z" fill={b}/><path d="M18 22h12c3 10 0 18-6 18s-9-8-6-18z" fill={a}/></>,
  hum:<><path d="M22 18C14 6 6 10 10 17c2 4 8 4 12 1zM27 17c4-13 14-11 12-4-1 5-7 6-12 4z" fill="#f4fbff"/><path d="M8 28c0-8 8-11 17-11s15 4 15 11-6 12-15 12S8 36 8 28z" fill={a}/><path d="M20 17.500v22M28 17.500v22" stroke={b} strokeWidth="5"/><path d="m40 28 5 0"/><circle cx="13" cy="26" r="2.2" fill="#2a2030" stroke="none"/><path d="M11 20c-2-4-5-5-7-5"/></>,
 }[bug.kind]}</Pic>
}

const RELIC:Record<string,ReactNode>={
 teacup:<><path d="M8 18h26v7c0 9-5 14-13 14S8 34 8 25z" fill="#fff8ee"/><path d="M34 21c9-3 9 11-1 10M6 42h30"/><path d="m24 18 3 4-3 3M13 28c3 3 9 3 13 0" stroke="#7fa3d2"/></>,
 button:<><circle cx="24" cy="24" r="17" fill="#e9b04a"/><circle cx="24" cy="24" r="11" fill="#f4c96a"/><path d="M20 20h.1M28 20h.1M20 28h.1M28 28h.1" strokeWidth="5"/></>,
 bell:<><path d="M24 9c-9 0-10 9-11 18-1 5-4 6-4 9h30c0-3-3-4-4-9-1-9-2-18-11-18z" fill="#f2c14e"/><circle cx="24" cy="39" r="3.5" fill="#c98842"/><path d="M24 9V5"/></>,
 key:<><path d="M21 27 39 9M34 14l5 5M29 19l4 4" stroke={INK} strokeWidth="6"/><path d="M21 27 39 9M34 14l5 5M29 19l4 4" stroke="#d9a94a" strokeWidth="2.5"/><circle cx="15" cy="33" r="9" fill="#e9b04a"/><circle cx="15" cy="33" r="3.5" fill="#fff8e8"/></>,
 marble:<><circle cx="24" cy="24" r="17" fill="#9fd0ee"/><path d="M12 28c8-12 16 6 24-8" stroke="#4f7fc0" strokeWidth="5"/><path d="M15 17c2-3 4-4 7-5" stroke="#fff" strokeWidth="3"/></>,
 swirl:<><path d="M24 7c12 0 18 9 16 18S28 41 20 39 8 28 11 21s13-9 18-3 0 13-5 12-5-8 0-8" fill="#d3c4b4"/></>,
 spoon:<><path d="M22 23c-1 8-6 9-4 20" stroke={INK} strokeWidth="7"/><path d="M22 23c-1 8-6 9-4 20" stroke="#c9ced6" strokeWidth="3"/><ellipse cx="25" cy="14" rx="8" ry="10.5" transform="rotate(18 25 14)" fill="#dfe3ea"/></>,
 horse:<><path d="M8 40c10 4 22 4 32 0M13 38l2-12c0-6 5-8 11-8l3-9 8 7-2 5-5-1c-1 6 2 12 3 18h-5l-3-9h-6l-2 9z" fill="#c98842"/><path d="M26 18c2-3 2-6 2-9" stroke="#e2574c" strokeWidth="4"/></>,
 map:<><path d="m7 12 11-4 12 4 11-4v28l-11 4-12-4-11 4z" fill="#35457e"/><path d="M18 8v28M30 12v28" stroke="#6c7dbd"/><path d="M13 20h.1M24 17h.1M35 23h.1M22 29h.1" stroke="#ffe28a" strokeWidth="4"/><circle cx="35" cy="23" r="5" stroke="#ff9a7a"/></>,
 snail:<><path d="M5 38h34c4 0 5-6 3-13M42 25l3-5M40 25l-1-6" /><path d="M8 38c0-3 5-6 10-6h20c2 0 3-4 4-7" fill="#e9c48a"/><circle cx="21" cy="23" r="13" fill="#d9a94a"/><circle cx="21" cy="23" r="6"/><path d="M21 10v4M21 32v4M8 23h4M30 23h4"/></>,
 egg:<><path d="M24 6c-9 0-15 14-15 22s6 14 15 14 15-6 15-14S33 6 24 6z" fill="#f7cdd8"/><path d="m10 23 5-4 5 4 4-4 5 4 5-4 4 4M10 32c9 4 19 4 28 0" stroke="#7fa3d2" strokeWidth="3"/></>,
 'music-box':<><path d="M8 22h32v18H8z" fill="#b8443a"/><path d="M8 22 12 9h26l2 13z" fill="#d9695a"/><path d="M40 31h5v-5"/><path d="M20 35v-7l7-2v7" stroke="#ffe28a"/><path d="M19 35h.1M26 33h.1" stroke="#ffe28a" strokeWidth="5"/></>,
}
export const RelicPic=({id,dim}:{id:string;dim?:boolean})=><Pic dim={dim} size={56}>{RELIC[id]??RELIC.button}</Pic>

const plate=<ellipse cx="24" cy="36" rx="20" ry="6" fill="#fffdf6"/>,steam=<path d="M18 13c-3-3 2-4 0-8M26 13c-3-3 2-4 0-8" stroke="#c9a88a"/>
const bowl=(soup:string,extra:ReactNode)=><>{steam}<ellipse cx="24" cy="22" rx="17" ry="6" fill={soup}/>{extra}<path d="M7 22c0 12 8 18 17 18s17-6 17-18c-6 8-28 8-34 0z" fill="#9cc7d8"/></>
const DISH:Record<string,ReactNode>={
 'radish-toast':<>{plate}<path d="M10 33V17c-3-7 31-7 28 0v16z" fill="#e9b46a"/><path d="M14 30V19c0-4 20-4 20 0v11z" fill="#fff4d8" stroke="none"/><circle cx="19" cy="22" r="4" fill="#ffe3ea" stroke="#e8527a"/><circle cx="28" cy="26" r="4" fill="#ffe3ea" stroke="#e8527a"/></>,
 'berry-shortcake':<>{plate}<path d="M9 35V23l27-6v18z" fill="#fff4e2"/><path d="M9 29h27" stroke="#e2434c" strokeWidth="4"/><path d="M9 23c6-8 18-10 27-6z" fill="#fffdf8"/><path d="M22 16c-4-7 9-8 6-1-1 3-5 4-6 1z" fill="#e2434c"/></>,
 'tomato-soup':bowl('#e2503c',<path d="M18 22c3-2 6 2 10 0" stroke="#ffe3cf" strokeWidth="2.5"/>),
 'sunny-salad':bowl('#a9cf6a',<><path d="M12 21c1-7 8-7 9 0M26 20c2-7 9-5 9 1" fill="#8fb551"/><circle cx="24" cy="19" r="3.5" fill="#e2503c"/><path d="M17 20h.1M31 21h.1" stroke="#ffc93c" strokeWidth="5"/></>),
 'pumpkin-pie':<>{plate}<path d="M7 34 38 20l4 9-8 6z" fill="#e58a3a"/><path d="M38 20c4-1 7 6 4 9" fill="#c98842" stroke={INK} strokeWidth="4"/><path d="M7 34h27l8-5" fill="#e9b46a"/><path d="M22 25c-2-5 6-8 8-3 3 0 3 4 0 4z" fill="#fffdf8"/></>,
 'harvest-stew':bowl('#c97f42',<path d="M15 21h.1M23 23h.1M31 20h.1M27 18h.1" stroke="#f2b34f" strokeWidth="6"/>),
 'carrot-cake':<>{plate}<path d="M10 34V20h28v14z" fill="#d99a5c"/><path d="M10 27h28" stroke="#fff4e2" strokeWidth="4"/><path d="M8 21c0-7 32-7 32 0 0 4-5 1-8 3s-5-1-8 1-5-1-8 0-8 1-8-4z" fill="#fff8ec"/><path d="m21 15 6-1-2-5z" fill="#f2893a"/></>,
 'blueberry-muffins':<>{plate}<path d="m14 24 3 13h14l3-13z" fill="#8fc4cf"/><path d="M20 25l1 12M28 25l-1 12"/><path d="M11 24c-3-8 6-9 7-12 3-5 13-3 14 1 5 2 8 7 5 11z" fill="#e0a766"/><path d="M19 18h.1M27 15h.1M30 21h.1M23 22h.1" stroke="#5a76cf" strokeWidth="5.5"/></>,
 'corn-chowder':bowl('#f7d98a',<path d="M16 21h.1M22 23h.1M30 21h.1M26 18h.1" stroke="#f2a53a" strokeWidth="5"/>),
 'moon-sorbet':<><path d="M14 24h20l-6 12v5h-8v-5z" fill="#e8f3f6"/><path d="M15 41h18"/><circle cx="19" cy="18" r="8" fill="#b7d5f2"/><circle cx="29" cy="18" r="8" fill="#cfe3f8"/><circle cx="24" cy="10" r="7" fill="#f7b9c8"/></>,
}
export const DishPic=({id,dim}:{id:string;dim?:boolean})=><Pic dim={dim} size={56}>{DISH[id]??bowl('#c97f42',null)}</Pic>
export const BagPic=()=><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" stroke={INK} strokeWidth="2" strokeLinejoin="round"><path d="M9 8V6c0-4 8-4 8 0v2" fill="none"/><path d="M5 10c0-2 1-3 3-3h10c2 0 3 1 3 3v9c0 2-1 4-4 4H9c-3 0-4-2-4-4z" fill="#ef7f6d"/><path d="M5 12c4 4 12 4 16 0" fill="none"/><rect x="11" y="13" width="4" height="4" rx="1" fill="#ffcb57"/></svg>
/** The to-do list's own pictures */
const JOB:Record<string,ReactNode>={
 fish:<><path d="M35 24l9-8v16z" fill="#e9964a"/><path d="M4 25c6-12 23-13 32-1-9 12-26 12-32 1z" fill="#f7cf62"/><path d="M13 22h.1" strokeWidth="4"/></>,
 bubbles:<><circle cx="18" cy="30" r="11" fill="#c9ecf8"/><circle cx="34" cy="17" r="7" fill="#c9ecf8"/><circle cx="33" cy="37" r="4" fill="#c9ecf8"/><path d="M12 27c1-3 3-4 5-4M31 15c1-1 2-2 3-2" stroke="#fff"/></>,
 bug:<><path d="M18 11c-2-4-5-5-8-5M30 11c2-4 5-5 8-5"/><circle cx="24" cy="15" r="6" fill="#3a2a2e"/><path d="M24 14c-11 0-15 9-13 18 2 7 8 10 13 10s11-3 13-10c2-9-2-18-13-18z" fill="#e2574c"/><path d="M24 15v27"/><path d="M17 25h.1M31 25h.1M18 34h.1M30 34h.1" strokeWidth="5"/></>,
 pot:<><path d="M8 20h32v12c0 7-5 11-16 11S8 39 8 32z" fill="#8fc4cf"/><path d="M5 20h38M4 25h4M40 25h4" strokeWidth="4"/><path d="M17 14c-3-4 3-5 0-9M27 14c-3-4 3-5 0-9" stroke="#c9a070"/></>,
 glim:<><path d="M13 21c-9-6-10 6-2 7M35 21c9-6 10 6 2 7" fill="#fffaf0"/><circle cx="24" cy="26" r="13" fill="#ffe27a"/><path d="M24 13c0-5 6-5 5-1" stroke="#8fb551"/><path d="M20 26h.1M28 26h.1" strokeWidth="3.600"/></>,
 star:<path d="M24 5l6 12 13 2-9.500 9.500L36 42l-12-6.500L12 42l2.500-13.500L5 19l13-2z" fill="#ffd152"/>,
 bun:<><path d="M6 31c0-14 8-20 18-20s18 6 18 20c0 7-7 10-18 10S6 38 6 31z" fill="#e9b46a"/><path d="M11 22c3-8 23-8 26 0-3 5-6 1-9 4s-6-3-9 0-6 0-8-4z" fill="#fffaf0"/><circle cx="24" cy="10" r="4.500" fill="#e2574c"/></>,
 rope:<><path d="M9 14c0 34 30 34 30 0" stroke="#e2675a" strokeWidth="4"/><path d="M9 5v10M39 5v10" strokeWidth="6.500"/><path d="M9 5v10M39 5v10" stroke="#ffd152" strokeWidth="2.800"/></>,
 snow:<><circle cx="24" cy="32" r="12" fill="#fff"/><circle cx="24" cy="14" r="8" fill="#fff"/><path d="M16.500 20.500c5 3 10 3 15 0" stroke="#e2574c" strokeWidth="4"/><path d="M24 14.500l7 1.500-7 1z" fill="#f2893a"/><path d="M21 12h.1M27 12h.1" strokeWidth="2.800"/></>,
 letter:<><path d="M6 13h36v24H6z" fill="#fff8ee"/><path d="m6 13 18 14 18-14" /><path d="M24 24c-3-4-8 0-4 4l4 3 4-3c4-4-1-8-4-4z" fill="#f27a94"/></>,
 dig:<><path d="M27 21 39 9M35 6l7 7" stroke={INK} strokeWidth="6"/><path d="M27 21 39 9M35 6l7 7" stroke="#dba262" strokeWidth="2.5"/><path d="M8 40c-2-9 3-17 11-21l10 10c-4 8-12 13-21 11z" fill="#c9ced6"/><path d="M13 35c0-4 2-7 5-9" stroke="#fff"/></>,
 heart:<><path d="M24 41C10 32 5 25 7 17c2-9 14-10 17-1 3-9 15-8 17 1 2 8-3 15-17 24z" fill="#8fbf56"/><path d="M14 17c1-2 2-3 4-3" stroke="#fff"/></>,
 friend:<path d="M24 41C10 32 5 25 7 17c2-9 14-10 17-1 3-9 15-8 17 1 2 8-3 15-17 24z" fill="#f27a94"/>,
}
export const JobPic=({id}:{id:string})=>JOB[id]?<Pic size={34}>{JOB[id]}</Pic>:<ItemPic id={id} size={34}/>
/** What can be built, small. */
const BUILD_PIC:Record<string,ReactNode>={
 'fairy-lights':<><path d="M8 44V9M40 44V9" stroke="#a9682f" strokeWidth="4"/><path d="M8 11c8 13 24 13 32 0" />{[[13,17,'#ffe08a'],[21,21,'#ffb3c4'],[29,21,'#bfe8c4'],[36,16,'#bcd8ff']].map(([x,y,c])=><ellipse key={x} cx={x} cy={+y+3} rx="3.400" ry="4.200" fill={c as string}/>)}</>,
 fountain:<><path d="M5 34h38l-4 9H9z" fill="#d3c4b4"/><path d="M8 34c5-3 27-3 32 0" fill="#7cc3e0"/><path d="M21 34V20h6v14z" fill="#e0d4c6"/><path d="M13 17h22c-1 5-5 6-11 6s-10-1-11-6z" fill="#d3c4b4"/><path d="M24 6v10M24 9c-6-3-13 1-14 14M24 9c6-3 13 1 14 14" stroke="#5fb0d6" strokeWidth="2.600"/><circle cx="24" cy="7" r="3" fill="#ffc93c"/></>,
 carousel:<><path d="M5 40h38v4H5z" fill="#f2dcb8"/><path d="M12 40V19M36 40V19M24 40V19" stroke="#e0a63c" strokeWidth="2.600"/><path d="M24 4 44 19H4z" fill="#e2675a"/><path d="M24 4l-7 15h14z" fill="#fff6e4"/><circle cx="24" cy="5" r="2.600" fill="#ffc93c"/><ellipse cx="12" cy="30" rx="6" ry="4" fill="#f59aa8"/><ellipse cx="36" cy="27" rx="6" ry="4" fill="#8fc4e8"/><circle cx="17" cy="26" r="3" fill="#f59aa8"/><circle cx="41" cy="23" r="3" fill="#8fc4e8"/></>,
 'stepping-stone':<><ellipse cx="16" cy="29" rx="12" ry="7" fill="#d3c4b4"/><ellipse cx="33" cy="20" rx="11" ry="6.5" fill="#e0d4c6"/></>,
 fence:<><path d="M4 21h40M4 33h40" stroke={INK} strokeWidth="6"/><path d="M4 21h40M4 33h40" stroke="#f2dcb8" strokeWidth="2.5"/>{[9,20,31,42].map(x=><path key={x} d={`M${x-4} 42V15l4-6 4 6v27z`} fill="#fff8ea"/>)}</>,
 'flower-box':<><path d="M6 27h36v13H6z" fill="#c98842"/><path d="M13 27V17M24 27V12M35 27V17" stroke="#7f9f45" strokeWidth="3"/><circle cx="13" cy="15" r="5.5" fill="#f59aa8"/><circle cx="24" cy="10" r="5.5" fill="#ffd972"/><circle cx="35" cy="15" r="5.5" fill="#b9a4e0"/></>,
 signpost:<><path d="M21 44V6h6v38z" fill="#a9682f"/><path d="M8 10h27l6 5-6 5H8zM40 24H15l-6 5 6 5h25z" fill="#dba262"/></>,
 lantern:<><path d="M24 4 40 17H8z" fill="#d3c4b4"/><path d="M14 17h20v12H14z" fill="#ffe08a"/><path d="M12 29h24l-4 5H16zM20 34h8v5h-8zM12 39h24v5H12z" fill="#d3c4b4"/></>,
 birdhouse:<><path d="M21 34h6v11h-6z" fill="#a9682f"/><path d="M11 19h26v16H11z" fill="#8fc4cf"/><path d="M6 21 24 5l18 16z" fill="#e2574c"/><circle cx="24" cy="26" r="4" fill="#4a2f2a"/></>,
 bench:<><path d="M6 15h36v7H6zM4 27h40v6H4z" fill="#dba262"/><path d="M10 33v9M38 33v9M12 22v5M36 22v5" strokeWidth="4"/></>,
 beehive:<><path d="M16 40v5M32 40v5"/><path d="M8 40c-2-8 1-12 3-14 0-8 5-9 6-12s4-7 7-7 6 4 7 7 6 4 6 12c2 2 5 6 3 14z" fill="#f2c564"/><path d="M11 26h26M16 15h16M8 34h32"/><circle cx="24" cy="33" r="4" fill="#4a2f2a"/></>,
 arch:<><path d="M9 44V22C9 2 39 2 39 22v22" stroke={INK} strokeWidth="8"/><path d="M9 44V22C9 2 39 2 39 22v22" stroke="#8fb551" strokeWidth="4"/>{[[9,34],[10,20],[17,10],[31,10],[38,20],[39,34]].map(([x,y])=><circle key={x+'-'+y} cx={x} cy={y} r="4" fill="#f27a94"/>)}</>,
 swing:<><path d="M8 44 13 8M18 44 13 8M30 44l5-36M40 44 35 8M10 9h28" strokeWidth="4"/><path d="M19 9v22M29 9v22"/><path d="M15 31h18v5H15z" fill="#e2574c"/></>,
 well:<><path d="M12 17v16M36 17v16" strokeWidth="4"/><path d="M4 19 24 5l20 14z" fill="#c9694a"/><path d="M8 31h32v12H8z" fill="#d3c4b4"/><path d="M8 37h32M18 31v6M30 31v6M24 37v6"/></>,
 windmill:<><path d="M16 45 19 20h10l3 25z" fill="#fff1da"/><path d="M17 21 24 11l7 10z" fill="#e2574c"/><path d="M24 21 9 9M24 21 39 9M24 21 9 34M24 21l15 13" stroke={INK} strokeWidth="6"/><path d="M24 21 9 9M24 21 39 9M24 21 9 34M24 21l15 13" stroke="#fff6e4" strokeWidth="2.5"/><circle cx="24" cy="21" r="3" fill="#ffc93c"/></>,
 'star-lamp':<><path d="M13 45V10c0-6 15-6 17 0" strokeWidth="4"/><path d="m30 12 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#ffd95e"/></>,
}
const MORE:Record<string,ReactNode>={
 sprinkler:<><path d="M15 44h18l-3-6H18z" fill="#d3c4b4"/><path d="M24 38V22" strokeWidth="4"/><path d="M14 20h20" strokeWidth="5"/><circle cx="24" cy="20" r="5" fill="#6fb8ea"/><path d="M10 15C7 13 5 14 3 18M38 15c3-2 5-1 7 3M12 9C8 6 5 7 3 9M36 9c4-3 7-2 9 0" stroke="#4f97cf"/></>,
 toadstool:<><path d="M18 25h12l2 18H16z" fill="#fff1da"/><path d="M4 27C5 4 43 4 44 27c-10 4-30 4-40 0z" fill="#e2574c"/><circle cx="17" cy="17" r="3.5" fill="#fffaf0"/><circle cx="30" cy="14" r="3" fill="#fffaf0"/><circle cx="35" cy="22" r="2.5" fill="#fffaf0"/></>,
 chimes:<><path d="M3 18h42M3 32h42" strokeWidth="5"/>{['#f0605a','#f7944a','#ffd152','#8ccf6a','#5b8fe0'].map((c,i)=><rect key={c} x={5+i*8} y={9+i*1.5} width="6.5" height={32-i*3} rx="2" fill={c}/>)}</>,
 'bird-bath':<><path d="M14 44h20l-3-5H17zM20 39l1-15h6l1 15z" fill="#d3c4b4"/><path d="M5 17h38c-2 7-9 9-19 9S7 24 5 17z" fill="#d3c4b4"/><path d="M8 17h32" stroke="#6fb8ea" strokeWidth="3"/><path d="M28 14c0-6 8-6 8 0zM36 11l3 1" fill="#7fa8e8"/></>,
 telescope:<><path d="M24 25 14 45M24 25l10 20M24 25v19" strokeWidth="4"/><path d="m8 30-3-6 14-8 4 7zM17 17l12-7 5 9-12 6z" fill="#e8b04a"/><path d="m28 9 10-6 7 11-11 6z" fill="#4a5fa8"/></>,
 hammock:<><path d="M6 44 9 10M42 44 39 10" strokeWidth="4"/><path d="M9 15c5 3 25 3 30 0-2 16-9 20-15 20S11 31 9 15z" fill="#fff1da"/><path d="M15 17c1 9 3 14 5 17M24 18v17M33 17c-1 9-3 14-5 17" stroke="#ef7f6d" strokeWidth="3.5"/></>,
 'flower-cart':<><path d="M5 21h31v11H9zM36 24l9-4" fill="#8fc4cf"/><circle cx="16" cy="37" r="7" fill="#f2dcb8"/><path d="M16 30v14M9 37h14M31 32v11"/><circle cx="11" cy="15" r="5" fill="#f27a94"/><circle cx="21" cy="12" r="5" fill="#ffd152"/><circle cx="31" cy="15" r="5" fill="#a9d8f5"/></>,
 tent:<><path d="M4 42C15 32 21 22 24 9c3 13 9 23 20 33z" fill="#f7c96a"/><path d="M15 42c5-6 8-13 9-21 1 8 4 15 9 21z" fill="#7a4a34"/><path d="M24 9V3l7 3-7 3" fill="#e2574c"/></>,
 lighthouse:<><path d="M13 45 18 17h12l5 28z" fill="#fffaf0"/><path d="m16 29-1 8h18l-1-8zM17.5 21h13" fill="#e2574c"/><path d="M19 10h10v7H19z" fill="#ffe08a"/><path d="m17 10 7-7 7 7z" fill="#e2574c"/><path d="M14 17h20M13 12 6 9M35 12l7-3" /></>,
 gazebo:<><path d="M4 20 24 4l20 16z" fill="#6fb3a6"/><path d="M9 21v21M19 21v21M29 21v21M39 21v21M9 33h10M29 33h10" strokeWidth="3.5"/><path d="M4 42h40" strokeWidth="5"/><circle cx="9" cy="24" r="3" fill="#f9a3bd"/><circle cx="39" cy="24" r="3" fill="#f9a3bd"/></>,
}
/** The wild friends, as KONO draws them in the journal */
const Eyes=({y=27,g=6}:{y?:number;g?:number})=><><g fill="#2a2030" stroke="none"><circle cx={24-g} cy={y} r="2.3"/><circle cx={24+g} cy={y} r="2.3"/></g><g fill="#ff9fb4" stroke="none"><ellipse cx={20-g} cy={y+4} rx="2.4" ry="1.5"/><ellipse cx={28+g} cy={y+4} rx="2.4" ry="1.5"/></g><path d={`M22 ${y+3}c1 2 3 2 4 0`} strokeWidth="1.8"/></>
const WILDS:Record<WildId,ReactNode>={
 mossbun:<><path d="M17 20C10 4 17 2 21 17M31 20C38 4 31 2 27 17" fill="#8fbf56"/><path d="M24 15c-11 0-15 8-15 15s6 13 15 13 15-6 15-13-4-15-15-15z" fill="#8fbf56"/><path d="M13 21l-3-4M35 21l3-4M22 14l-1-4M27 14l2-3" stroke="#6da544"/><ellipse cx="24" cy="36" rx="8" ry="6" fill="#f3f0cf" stroke="none"/><Eyes/></>,
 twiglet:<><path d="M18 40v6M30 40v6M16 14 10 4M10 8H6M32 14l6-10M38 8h4" strokeWidth="2.6"/><path d="M24 11c-11 0-14 8-14 16s6 14 14 14 14-6 14-14-3-16-14-16z" fill="#b98a5c"/><circle cx="18" cy="24" r="6" fill="#fff4dc"/><circle cx="30" cy="24" r="6" fill="#fff4dc"/><g fill="#2a2030" stroke="none"><circle cx="18" cy="24" r="2.6"/><circle cx="30" cy="24" r="2.6"/></g><path d="m22 28 2 4 2-4z" fill="#f2a53a"/><path d="M19 36h.1M24 37h.1M29 36h.1" stroke="#f0d9b0" strokeWidth="3"/></>,
 pebblo:<><path d="M9 40v4M37 40v4" strokeWidth="6"/><path d="M4 38C3 20 14 11 25 11s20 10 19 27z" fill="#b9aea6"/><path d="M12 19c4-6 18-9 25-1" stroke="#9cc05c" strokeWidth="5"/><circle cx="24" cy="32" r="11" fill="#e3c79a"/><Eyes y={31} g={4.5}/></>,
 dripple:<><path d="M24 3c2 8 15 14 15 26 0 9-7 15-15 15S9 38 9 29C9 17 22 11 24 3z" fill="#7cc4e4"/><path d="m9 26-6-4M9 30H3M39 26l6-4M39 30h6" stroke="#f59ab4" strokeWidth="3"/><path d="M15 23c1-3 2-5 4-6" stroke="#fff"/><Eyes/></>,
 honeypuff:<><circle cx="13" cy="15" r="5" fill="#ffcf5c"/><circle cx="35" cy="15" r="5" fill="#ffcf5c"/><path d="M20 11 18 4M28 11l2-7"/><path d="M24 11c-12 0-16 8-16 17s7 15 16 15 16-6 16-15-4-17-16-17z" fill="#ffcf5c"/><path d="M10 36h28M12 18h24" stroke="#8a5a34" strokeWidth="3.5"/><Eyes y={26}/></>,
 gustling:<><path d="M13 15 11 5l9 5M35 15l2-10-9 5" fill="#f4f8ff"/><path d="M13 40c-8 1-12-9-5-13-2-8 6-15 14-13 9-5 18 2 17 11 8 3 6 15-3 15-4 4-10 3-12 0-3 3-8 3-11 0z" fill="#f4f8ff"/><path d="M33 34c3 0 4-3 2-4" stroke="#a9c8f0"/><Eyes/></>,
 blushwing:<><path d="M22 11c-3-4-2-7 0-8M26 11c0-4 2-6 5-7" stroke="#f07f9f" strokeWidth="3"/><path d="M24 11c-11 0-14 8-14 16s6 15 14 15 14-7 14-15-3-16-14-16z" fill="#f9a3bd"/><path d="M10 24c-7 2-7 10 0 12M38 24c7 2 7 10 0 12" fill="#f07f9f"/><path d="M20 42v4M28 42v4"/><g fill="#2a2030" stroke="none"><circle cx="18" cy="24" r="2.3"/><circle cx="30" cy="24" r="2.3"/></g><path d="m21 27 3 5 3-5z" fill="#f2a53a"/></>,
 sporeling:<><path d="M14 24h20v13c0 8-20 8-20 0z" fill="#fff1da"/><path d="M4 25C5 1 43 1 44 25c-10 3-30 3-40 0z" fill="#d97ab0"/><circle cx="16" cy="15" r="3" fill="#fff4fa"/><circle cx="28" cy="11" r="3" fill="#fff4fa"/><circle cx="36" cy="19" r="2.5" fill="#fff4fa"/><Eyes y={31} g={4.5}/></>,
 dozebat:<><path d="M10 26C2 20 1 30 5 38c2-3 5-3 7 0M38 26c8-6 9 4 5 12-2-3-5-3-7 0" fill="#5b4d9a"/><path d="m11 20 1-12 8 6M37 20 36 8l-8 6" fill="#7a6bb8"/><path d="M24 13c-11 0-14 7-14 15s6 14 14 14 14-6 14-14-3-15-14-15z" fill="#7a6bb8"/><path d="M15 15C19 1 32 0 39 9c-5-1-6 1-7 6-5-3-11-3-17 0z" fill="#fff0c4"/><path d="M15 27c1 2 4 2 5 0M28 27c1 2 4 2 5 0M22 32c1 2 3 2 4 0"/></>,
 twinklemouse:<><circle cx="12" cy="15" r="8" fill="#f2e6c8"/><circle cx="36" cy="15" r="8" fill="#f2e6c8"/><circle cx="12" cy="15" r="4" fill="#ffd95e"/><circle cx="36" cy="15" r="4" fill="#ffd95e"/><path d="M24 14c-10 0-14 7-14 14s6 14 14 14 14-7 14-14-4-14-14-14z" fill="#f2e6c8"/><path d="M24 3v5M21.5 5.500h5M43 27v4M41 29h4" stroke="#e9a23a"/><Eyes/></>,
}
export const WildPic=({id,dim}:{id:WildId;dim?:boolean})=><Pic size={56} dim={dim}>{WILDS[id]}</Pic>
export const BuildPic=({id,size=52}:{id:string;size?:number})=><Pic size={size}>{BUILD_PIC[id]??MORE[id]}</Pic>

/** Those who pass through, drawn small for the journal */
export function TravellerPic({id,dim}:{id:'fluffle'|'pinch'|'dawdle'|'pip';dim?:boolean}){
 const eyes=(x:number,y:number,g=6)=><path d={`M${x} ${y}h.1M${x+g} ${y}h.1`} strokeWidth="3.4" stroke="#2a2030"/>
 return <Pic dim={dim} size={52}>{{
  fluffle:<><path d="M10 34c-6-1-7-10-1-12-1-8 9-11 13-6 5-6 15-2 14 6 6 1 7 10 1 12-6 4-21 4-27 0z" fill="#f7f5ff"/><ellipse cx="24" cy="27" rx="8" ry="7.500" fill="#c9b8e6"/>{eyes(21,26)}<path d="M15 20c-3-1-4-4-2-6M33 20c3-1 4-4 2-6" stroke="#d9a23c" strokeWidth="3"/><path d="M17 41v2M24 42v2M31 41v2" stroke="#6fa8d8" strokeWidth="2.600"/></>,
  pinch:<><path d="M37 20l7-5M9 17c-6 0-6 10 1 10" strokeWidth="4" stroke="#5897b0"/><ellipse cx="24" cy="22" rx="15" ry="12" fill="#6fb0c8"/><path d="M18 10h12" strokeWidth="3"/><circle cx="24" cy="7" r="2" fill="#f2c14e"/><ellipse cx="24" cy="33" rx="10" ry="7" fill="#ef7a5c"/>{eyes(21,32)}<circle cx="10" cy="34" r="4" fill="#ef7a5c"/><circle cx="38" cy="34" r="4" fill="#ef7a5c"/></>,
  dawdle:<><path d="M6 41h33c4 0 5-3 5-7v-9" stroke="#7a4130" strokeWidth="9"/><path d="M6 41h33c4 0 5-3 5-7v-9" stroke="#e8c48a" strokeWidth="5.600"/><circle cx="20" cy="27" r="12" fill="#b9764a"/><path d="M20 27c0-3 5-2 5 1s-8 5-9-1 9-9 12-2" stroke="#e7bd88"/><path d="M7 13h26l3 5H4z" fill="#e2675a"/><path d="M14 13l-1 5M20 13v5M27 13l1 5" stroke="#fff6e4"/>{eyes(42,24,4)}</>,
  pip:<><path d="M20 13c-2-5-6-8-11-8M28 13c2-5 6-8 11-8" stroke="#5f8a3c"/><ellipse cx="24" cy="33" rx="8" ry="11" fill="#8fc062"/><circle cx="24" cy="18" r="9" fill="#9fd070"/>{eyes(21,18)}<path d="M19 27l5 2 5-2v5l-5-2-5 2z" fill="#e2574c"/><ellipse cx="35" cy="31" rx="5" ry="6.500" fill="#b9682f"/><path d="M28 23l15 14" stroke="#fff1da"/></>,
 }[id]}</Pic>
}
