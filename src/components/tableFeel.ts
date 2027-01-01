import {useEffect,useLayoutEffect,useRef,type PointerEvent,type MouseEvent,type RefObject} from 'react'
import {startMusic,stopMusic} from '../arcadeAudio'
import {haptic} from '../game/haptics'
import {openCue,type Cue} from '../store/tableCues'
import {playBeats,tableSound} from '../tableSounds'
import type {TableHandle} from './Table3D'

/** How KONO's tables feel, shared by KONO Seven, KONO Last Card, Mini Golf and KONO Mahjong: what each thing that
 * happens sounds and looks like, cards and tiles you can throw, and hands that make room. */
const still=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches

/** Plays what happened each time the game changes (`make`, store/tableCues), and the table's music. */
export function useTableCues<G>(g:G,make:(old:G,g:G)=>Cue,sound:boolean,table:RefObject<TableHandle|null>,music:'cards'|'tiles',cards:number){
 const was=useRef(g),stops=useRef<(()=>void)[]>([])
 useEffect(()=>{startMusic(music,sound);return()=>stopMusic()},[music,sound])
 useEffect(()=>{const open=playBeats(openCue(cards).beats,sound),list=stops.current;return()=>{open();for(const s of list.splice(0))s()}},[]) // eslint-disable-line react-hooks/exhaustive-deps -- the deal, once
 useEffect(()=>{
  const old=was.current;if(old===g)return
  was.current=g;const c=make(old,g);table.current?.cue(c);stops.current=[...stops.current.slice(-3),playBeats(c.beats,sound)];if(c.buzz)haptic(c.buzz)
 },[g]) // eslint-disable-line react-hooks/exhaustive-deps -- once for each change
}

/** Throw a card: press one, slide it up (or onto `target`), and let go. A plain tap still works as before, and so do
 * the keyboard and screen readers: this only adds to the button underneath. Cards are found by `data-throw`. */
export function useThrow({can,drop,sound,target}:{can:(id:number)=>boolean;/** Let go above: true if it went */drop:(id:number,over:Element|null)=>boolean;sound:boolean;/** Only counts over one of these */target?:string}){
 const held=useRef<{el:HTMLElement;id:number;x:number;y:number;on:boolean;pointer:number;far:boolean;vx:number;lastX:number}|null>(null),skip=useRef(false)
 const table=(el:Element)=>el.closest<HTMLElement>('.card-table')
 const over=(x:number,y:number)=>target?document.elementsFromPoint(x,y).find(e=>e.matches(target)||e.closest(target))?.closest(target)??null:null
 const let_go=()=>{const h=held.current;held.current=null;if(!h)return;table(h.el)?.removeAttribute('data-aim');h.el.classList.remove('is-flying');for(const k of ['translate','rotate','scale'])h.el.style.removeProperty(k)}
 useEffect(()=>()=>{held.current=null},[])
 return {
  onPointerDown:(e:PointerEvent<HTMLElement>)=>{
   skip.current=false;if(e.button||held.current)return
   const el=(e.target as Element).closest<HTMLElement>('[data-throw]'),id=Number(el?.dataset.throw);if(!el||!can(id))return
   held.current={el,id,x:e.clientX,y:e.clientY,on:false,pointer:e.pointerId,far:false,vx:0,lastX:e.clientX}
  },
  onPointerMove:(e:PointerEvent<HTMLElement>)=>{
   const h=held.current;if(!h||h.pointer!==e.pointerId)return
   const dx=e.clientX-h.x,dy=e.clientY-h.y
   if(!h.on){if(Math.hypot(dx,dy)<9)return;h.on=true;e.currentTarget.setPointerCapture(e.pointerId);h.el.classList.add('is-flying');tableSound('grab',sound,{seat:0});haptic('select')}
   h.vx=h.vx*.7+(e.clientX-h.lastX)*.3;h.lastX=e.clientX
   h.el.style.translate=`${dx}px ${dy}px`;if(!still()){h.el.style.rotate=Math.max(-16,Math.min(16,h.vx*2.2)).toFixed(1)+'deg';h.el.style.scale='1.12'}
   const far=target?!!over(e.clientX,e.clientY):dy<-58
   if(far!==h.far){h.far=far;table(h.el)?.toggleAttribute('data-aim',far);if(far)haptic('select')}
  },
  onPointerUp:(e:PointerEvent<HTMLElement>)=>{
   const h=held.current;if(!h||h.pointer!==e.pointerId)return
   const far=h.far,at=over(e.clientX,e.clientY);skip.current=h.on
   if(h.on&&far&&drop(h.id,at)){const t=table(h.el);t?.removeAttribute('data-aim');held.current=null;
    // It's gone if the game took it; if the game wants to know more first (a color, who), it slides back to wait
    window.setTimeout(()=>{if(h.el.isConnected){held.current=h;let_go()}},60);return}
   if(h.on)tableSound('slide',sound,{seat:0})
   let_go()
  },
  onPointerCancel:let_go,
  // The press that ends a throw isn't also a tap
  onClickCapture:(e:MouseEvent<HTMLElement>)=>{if(skip.current){skip.current=false;e.preventDefault();e.stopPropagation()}},
 }
}

/** Cards in a hand slide over to make room, instead of jumping. `order` is what they are, in order. */
export function useMakeRoom(box:RefObject<HTMLElement|null>,order:string){
 const at=useRef(new Map<string,{x:number;y:number}>())
 useLayoutEffect(()=>{
  const now=new Map<string,{x:number;y:number}>(),quiet=still()
  for(const el of box.current?.querySelectorAll<HTMLElement>(':scope>[data-card]')??[]){
   const k=el.dataset.card!,p={x:el.offsetLeft,y:el.offsetTop},was=at.current.get(k);now.set(k,p)
   if(!quiet&&was&&(was.x!==p.x||was.y!==p.y))el.animate([{transform:`translate(${was.x-p.x}px,${was.y-p.y}px)`},{transform:'none'}],{duration:280,easing:'cubic-bezier(.3,1.25,.5,1)'})
  }
  at.current=now
 },[box,order])
}
