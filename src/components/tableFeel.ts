import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent,type MouseEvent,type RefObject} from 'react'
import {startMusic,stopMusic} from '../arcadeAudio'
import {haptic} from '../game/haptics'
import {openCue,type Cue} from '../store/tableCues'
import {playBeats,readyTable,tableSound} from '../tableSounds'
import type {TableHandle} from './Table3D'
import {slam,slamming,THROW_SOUND,readThrow} from './throwLook'

/** How KONO's tables feel, shared by KONO Seven, KONO Last Card, Mini Golf and KONO Mahjong: what each thing that
 * happens sounds and looks like, cards and tiles you can throw, and hands that make room. */
const still=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches

/** Plays what happened each time the game changes (`make`, store/tableCues), and the table's music. */
export function useTableCues<G>(g:G,make:(old:G,g:G)=>Cue,sound:boolean,table:RefObject<TableHandle|null>,music:'cards'|'tiles',cards:number){
 const was=useRef(g),stops=useRef<(()=>void)[]>([]),jolts=useRef<number[]>([])
 useEffect(()=>readyTable(sound,music==='tiles'),[music,sound])
 useEffect(()=>{startMusic(music,sound);return()=>stopMusic()},[music,sound])
 useEffect(()=>{const open=playBeats(openCue(cards).beats,sound),list=stops.current,hits=jolts.current;return()=>{open();for(const j of hits)window.clearTimeout(j);for(const s of list.splice(0))s()}},[]) // eslint-disable-line react-hooks/exhaustive-deps -- the deal, once
 useEffect(()=>{
  const old=was.current;if(old===g)return
  was.current=g;const c=make(old,g);table.current?.cue(c)
  // Your own way of throwing has a sound of its own where the card comes down
  const thrown=c.pows.some(p=>p.k==='throw'&&p.seat===0),soft=thrown?THROW_SOUND[readThrow()]:undefined,down=thrown?c.pows.find(p=>p.k==='slap'||p.k==='ripple'):undefined,at=down?.at??0
  if(down&&!still()){if(soft)c.beats.push({s:soft,seat:0,at:at+40});if(slamming()){c.beats.push({s:'slam',seat:0,at});jolts.current.push(window.setTimeout(()=>haptic('heavy'),at));if(!c.word)table.current?.cue({beats:[],pows:[],word:{text:'Slam!',tone:'cool',at}})}}
  stops.current=[...stops.current.slice(-3),playBeats(c.beats,sound)];if(c.buzz)haptic(c.buzz)
 },[g]) // eslint-disable-line react-hooks/exhaustive-deps -- once for each change
}

/** A flick this fast slams it (pixels a ms) */
const HARD=1.3
/** Throw a card: press one, slide it up (or onto `target`), and let go. A plain tap still works as before, and so do
 * the keyboard and screen readers: this only adds to the button underneath. Cards are found by `data-throw`. */
export function useThrow({can,drop,sound,target,above,ready,slide,settle}:{/** Counts as soon as it's over the top of this, instead of a good way up */above?:RefObject<HTMLElement|null>;/** Whether one can go now; if not, it can still be moved about */ready?:()=>boolean;/** It's over its own hand, here (null: above it) */slide?:(el:HTMLElement,id:number,at:{x:number;y:number}|null)=>void;/** Let go over its own hand */settle?:(el:HTMLElement,id:number)=>void;can:(id:number)=>boolean;/** Let go above: true if it went */drop:(id:number,over:Element|null)=>boolean;sound:boolean;/** Only counts over one of these */target?:string}){
 const held=useRef<{el:HTMLElement;id:number;x:number;y:number;on:boolean;pointer:number;far:boolean;vx:number;lastX:number;/** How fast it's going up, in pixels a ms */vy:number;lastY:number;lastT:number}|null>(null),skip=useRef(false)
 const table=(el:Element)=>el.closest<HTMLElement>('.card-table')
 const over=(x:number,y:number)=>target?document.elementsFromPoint(x,y).find(e=>e.matches(target)||e.closest(target))?.closest(target)??null:null
 const let_go=()=>{const h=held.current;held.current=null;if(!h)return;table(h.el)?.removeAttribute('data-aim');h.el.classList.remove('is-flying');for(const k of ['translate','rotate','scale'])h.el.style.removeProperty(k)}
 useEffect(()=>()=>{held.current=null},[])
 // Followed on the whole page, so a quick flick is never lost by leaving the hand.
 type Ev=globalThis.PointerEvent
  const move=(e:Ev)=>{
   const h=held.current;if(!h||h.pointer!==e.pointerId)return
   const dx=e.clientX-h.x,dy=e.clientY-h.y
   if(!h.on){if(Math.hypot(dx,dy)<9)return;h.on=true;h.el.classList.add('is-flying');tableSound('grab',sound,{seat:0});haptic('select')}
   h.vx=h.vx*.7+(e.clientX-h.lastX)*.3;h.lastX=e.clientX;{const ms=e.timeStamp-h.lastT;if(ms>0){h.vy=h.vy*.5+(h.lastY-e.clientY)/ms*.5;h.lastY=e.clientY;h.lastT=e.timeStamp}}
   h.el.style.translate=`${dx}px ${dy}px`;if(!still()){h.el.style.rotate=Math.max(-16,Math.min(16,h.vx*2.2)).toFixed(1)+'deg';h.el.style.scale='1.12'}
   const far=(!ready||ready())&&(target?!!over(e.clientX,e.clientY):above?.current?e.clientY<above.current.getBoundingClientRect().top-12:dy<-58);slide?.(h.el,h.id,far?null:{x:e.clientX,y:e.clientY})
   if(far!==h.far){h.far=far;table(h.el)?.toggleAttribute('data-aim',far);if(far)haptic('select')}
  }
  const up=(e:Ev)=>{
   const h=held.current;if(!h||h.pointer!==e.pointerId)return
   const far=h.far,at=over(e.clientX,e.clientY);skip.current=h.on;if(h.on&&far&&h.vy>HARD&&e.timeStamp-h.lastT<90&&!still())slam();window.setTimeout(()=>{skip.current=false},0)
   if(h.on&&far&&drop(h.id,at)){const t=table(h.el);t?.removeAttribute('data-aim');held.current=null;
    // It's gone if the game took it; if the game wants to know more first (a color, who), it slides back to wait
    window.setTimeout(()=>{if(h.el.isConnected){held.current=h;let_go()}},60);return}
   if(h.on){tableSound('slide',sound,{seat:0});settle?.(h.el,h.id)}
   let_go()
  }
 const now=useRef({move,up,let_go});useEffect(()=>{now.current={move,up,let_go}})
 useEffect(()=>{
  const m=(e:Ev)=>now.current.move(e),u=(e:Ev)=>now.current.up(e),c=()=>now.current.let_go()
  window.addEventListener('pointermove',m);window.addEventListener('pointerup',u);window.addEventListener('pointercancel',c)
  return()=>{window.removeEventListener('pointermove',m);window.removeEventListener('pointerup',u);window.removeEventListener('pointercancel',c)}
 },[])
 return {
  onPointerDown:(e:PointerEvent<HTMLElement>)=>{
   skip.current=false;if(e.button||held.current)return
   const el=(e.target as Element).closest<HTMLElement>('[data-throw]'),id=Number(el?.dataset.throw);if(!el||!can(id))return
   held.current={el,id,x:e.clientX,y:e.clientY,on:false,pointer:e.pointerId,far:false,vx:0,lastX:e.clientX,vy:0,lastY:e.clientY,lastT:e.timeStamp}
  },
  // The press that ends a throw isn't also a tap
  onClickCapture:(e:MouseEvent<HTMLElement>)=>{if(skip.current){skip.current=false;e.preventDefault();e.stopPropagation()}},
 }
}

/** Cards in a hand slide over to make room, instead of jumping. `order` is what they are, in order. */
export function useMakeRoom(box:RefObject<HTMLElement|null>,order:string){
 const at=useRef(new Map<string,{x:number;y:number}>()),running=useRef<Animation[]>([])
 useLayoutEffect(()=>{
  const now=new Map<string,{x:number;y:number}>(),quiet=still();running.current=[]
  for(const el of box.current?.querySelectorAll<HTMLElement>(':scope>[data-card]')??[]){
   const k=el.dataset.card!,p={x:el.offsetLeft,y:el.offsetTop},was=at.current.get(k);now.set(k,p)
   if(!quiet&&was&&(was.x!==p.x||was.y!==p.y))running.current.push(el.animate([{transform:`translate(${was.x-p.x}px,${was.y-p.y}px)`},{transform:'none'}],{duration:280,easing:'cubic-bezier(.3,1.25,.5,1)'}))
  }
  at.current=now
 },[box,order])
 /** They're there already: no sliding this time. */
 return ()=>{for(const a of running.current)a.cancel();running.current=[]}
}

/** What someone just did, for the strip of plays and the light: who, for how long it's theirs (ms), and a key for `show`. */
export type Did={who:number;ms:number;show?:string|number}
export type Play<T>=Did&{key:number;what:T}
/** Keeps what's happening easy to follow, one thing at a time: the light stays on whoever is playing until what they did
 * has landed, and only then moves on; and the last few plays are kept for the strip. */
export function useFollow<G,T>(g:G,turn:number,did:(old:G,g:G)=>(Did&{what?:T})|null){
 const was=useRef(g),n=useRef(0),[light,setLight]=useState(turn),[plays,setPlays]=useState<Play<T>[]>([])
 useEffect(()=>{
  const old=was.current;if(old===g)return
  was.current=g;const d=did(old,g),jobs=[window.setTimeout(()=>{if(d)setLight(d.who);if(d?.what!==undefined)setPlays(p=>[{...d,what:d.what as T,key:++n.current},...p].slice(0,6))},0),window.setTimeout(()=>setLight(turn),d?.ms??0)]
  return()=>jobs.forEach(j=>window.clearTimeout(j))
 },[g]) // eslint-disable-line react-hooks/exhaustive-deps -- once for each change
 return {light,plays}
}
const SPEED='kono-card-speed'
/** How fast the others play (kept on this device): at an easy pace, or about twice that. */
export function useSpeed(){
 const [fast,setFast]=useState(()=>{try{return localStorage.getItem(SPEED)==='fast'}catch{return false}})
 return {fast,pace:fast?.5:1,flip:()=>{setFast(!fast);try{localStorage.setItem(SPEED,fast?'easy':'fast')}catch{/* not kept */}}}
}

/** How a card game goes, in a few pictures: shown the first time it's played on this device, and again from "?". The
 * others wait while it's open. */
export type Guide='last'|'golf'|'seven'|'mahjong'
const SEEN='kono-howto-'
export function useHowTo(game:Guide){
 const [open,setOpen]=useState(()=>{try{return localStorage.getItem(SEEN+game)!=='1'}catch{return false}})
 return {open,show:()=>setOpen(true),close:()=>{setOpen(false);try{localStorage.setItem(SEEN+game,'1')}catch{/* shown again next time */}}}
}
