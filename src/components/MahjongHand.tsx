import {useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {kindOf,tileName} from '../store/mahjong'
import {tableSound} from '../tableSounds'
import {useMakeRoom,useThrow} from './tableFeel'
import {tileUrl} from './tileArt'

export const Tile=({t,small=false,named=true}:{t:number;small?:boolean;named?:boolean})=><span className={'mah-tile'+(small?' is-small':'')} role={named?'img':undefined} aria-label={named?tileName(t):undefined} style={{backgroundImage:`url(${tileUrl(kindOf(t))})`}}/>

const suit=(t:number)=>Math.min(3,Math.floor(kindOf(t)/9))

/** Your tiles on their rack. Tap one to pick it up (and again to let it go), slide it up to let it go in one move, or
 * slide it along to keep your tiles the way you like: the others make room as you go. */
export default function MahjongHand({tiles,tidy,room,mine,marks,picked,sound,dealing,onTap,onLet,onOrder}:{tiles:number[];/** In order, so each kind stands a little apart; not once you've moved them */tidy:boolean;/** How many there can be, so they stay put when one comes or goes */room:number;mine:boolean;marks:(t:number)=>{look:string;say:string};picked:number|null;sound:boolean;dealing:boolean;onTap:(t:number)=>void;onLet:(t:number)=>void;onOrder:(order:number[])=>void}){
 const rack=useRef<HTMLDivElement>(null),from=useRef<{slots:{x:number;y:number;w:number;h:number}[];to:number}|null>(null),put=useRef<{el:HTMLElement;x:number;y:number}|null>(null),[placing,setPlacing]=useState(0)
 const all=()=>[...rack.current?.querySelectorAll<HTMLElement>(':scope>[data-card]')??[]]
 const clear=()=>{from.current=null;for(const el of all())if(!el.classList.contains('is-flying'))el.style.removeProperty('translate')}
 const toss=useThrow({sound,above:rack,can:()=>true,ready:()=>mine,drop:t=>{if(!mine||!tiles.includes(t))return false;clear();onLet(t);return true},
  slide:(el,t,at)=>{
   const els=all(),me=tiles.indexOf(t);if(me<0)return
   const f=from.current??={slots:els.map(e=>({x:e.offsetLeft,y:e.offsetTop,w:e.offsetWidth,h:e.offsetHeight})),to:me};let to=me
   if(at){const b=rack.current!.getBoundingClientRect(),x=at.x-b.left,y=at.y-b.top;let near=Infinity;f.slots.forEach((s,i)=>{const d=Math.hypot(x-s.x-s.w/2,(y-s.y-s.h/2)*1.3);if(d<near){near=d;to=i}})}
   if(to===f.to)return
   f.to=to;if(at)tableSound('pick',sound,{seat:0,level:to%5})
   els.forEach((e,i)=>{if(e===el)return;const j=i>me&&i<=to?i-1:i<me&&i>=to?i+1:i;e.style.translate=j===i?'':`${f.slots[j].x-f.slots[i].x}px ${f.slots[j].y-f.slots[i].y}px`})
  },
  settle:(el,t)=>{
   const f=from.current,me=tiles.indexOf(t);if(!f||me<0||f.to===me){clear();return}
   const r=el.getBoundingClientRect(),next=tiles.filter(x=>x!==t);next.splice(f.to,0,t);put.current={el,x:r.left,y:r.top};from.current=null;onOrder(next);setPlacing(n=>n+1)
  }})
 const calm=useMakeRoom(rack,tiles.join())
 // Slid to a new place: everyone is where they already looked to be, and the one you held drops in.
 useLayoutEffect(()=>{
  const p=put.current;if(!p)return
  put.current=null;const box=rack.current!;calm();box.classList.add('is-placing')
  for(const e of all())for(const k of ['translate','rotate','scale'])e.style.removeProperty(k)
  const r=p.el.getBoundingClientRect();if(document.documentElement.dataset.motion!=='reduced'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)p.el.animate([{transform:`translate(${p.x-r.left}px,${p.y-r.top}px) scale(1.12)`},{transform:'translateY(5px)',offset:.7},{transform:'none'}],{duration:240,easing:'ease-out'})
  tableSound('clack',sound,{seat:0,level:3});requestAnimationFrame(()=>requestAnimationFrame(()=>box.classList.remove('is-placing')))
 },[placing]) // eslint-disable-line react-hooks/exhaustive-deps -- once for each tile put down
 return <div className={'mah-hand'+(dealing?' is-deal':'')+(mine?' is-mine':'')} style={{'--room':room,'--half':room>8?Math.ceil(room/2):room} as CSSProperties} ref={rack} {...toss} role="group" aria-label="Your hand">{tiles.map((t,i):ReactNode=>{const m=marks(t);return <button type="button" key={t} data-card={t} data-throw={t} style={{'--k':i} as CSSProperties} className={m.look+(t===picked?' is-picked':'')+(tidy&&i&&suit(t)!==suit(tiles[i-1])?' is-apart':'')} aria-pressed={t===picked} aria-label={tileName(t)+m.say} onClick={()=>onTap(t)}><Tile t={t} named={false}/></button>})}</div>
}
