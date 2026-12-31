import './alive.css'
import {motionOn} from './motionCore'

const RUN='.cozy-task-row[data-grow]'
/** What makes the lists and the text bars feel alive (alive.css has the parts that only need CSS). Loaded a moment
 * after KONO opens (Workspace › startAlive), and quiet whenever motion is turned down. It only ever moves things that
 * are already there with the Web Animations API, so React's own elements and classes are left as they are. */

const SPRING='cubic-bezier(.3,1.5,.5,1)'
/** Things that spring in the first time they're seen. */
const ROWS=['.swipe-row','.wb-family-event','.wb-class-compact','.today-then li','.today-summary>span','.week-strip li','.planner-strip-day','.class-card','.class-rows>*','.plan-chip'].map(s=>'#workspace-main '+s).join(',')
/** Things that hang and swing, like the signs with a day's name on. */
const SIGNS='#workspace-main :is(.today-card-day,.wb-agenda-day>summary h3)'
/** Everything that moves up when something above it is finished and goes. */
const MOVERS='#workspace-main :is(.swipe-row,.wb-family-event,.today-then li,.up-next,.today-then,.today-card-day)'
const DONE='.cozy-complete,.today-then-tick,.up-next-done'
const FIELD='input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=color]),textarea'

export function startAlive(){
 const seen=new WeakSet<Element>()
 let batch=0,batchAt=0,raf=0
 const watcher=new IntersectionObserver(entries=>{
  if(performance.now()-batchAt>160){batch=0;batchAt=performance.now()}
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting)continue
   watcher.unobserve(target)
   if(!motionOn())continue
   const delay=Math.min(batch++,9)*45
   if(target.matches(SIGNS))(target as HTMLElement).animate([{transform:'rotate(-9deg)'},{transform:'rotate(6deg)',offset:.3},{transform:'rotate(-3deg)',offset:.6},{transform:'none'}],{duration:900,delay,easing:'ease-in-out',fill:'backwards'})
   else (target as HTMLElement).animate([{transform:'translateY(16px) scale(.96)'},{transform:'none'}],{duration:480,delay,easing:SPRING,fill:'backwards'})
  }
 },{rootMargin:'0px 0px 30px'})
 // A bar's little level only plays while it's on screen.
 const live=new IntersectionObserver(entries=>{for(const {target,isIntersecting} of entries)target.toggleAttribute('data-live',isIntersecting)})
 const find=()=>{raf=0;for(const el of document.querySelectorAll(RUN))if(!seen.has(el)){seen.add(el);live.observe(el)};for(const el of document.querySelectorAll(ROWS+','+SIGNS))if(!seen.has(el)){seen.add(el);watcher.observe(el)}}
 const pages=new MutationObserver(()=>{if(!raf)raf=requestAnimationFrame(find)})
 const root=document.getElementById('root')
 if(root)pages.observe(root,{childList:true,subtree:true})
 find()

 // Finishing something: its card is washed in green from the tick and its plant blooms; when the card goes, the ones
 // below glide up into the gap.
 const click=(e:MouseEvent)=>{
  const ground=(e.target as Element|null)?.closest?.('.task-run')
  if(ground&&motionOn())jump(ground.querySelector('b'))
  const button=(e.target as Element|null)?.closest?.(DONE)
  if(!button||!motionOn()||button.getAttribute('aria-pressed')==='true')return
  const card=button.closest<HTMLElement>('.cozy-task-row,.today-then li,.up-next')
  const was=new Map([...document.querySelectorAll<HTMLElement>(MOVERS)].map(el=>[el,el.getBoundingClientRect().top] as const))
  const height=document.getElementById('workspace-main')?.scrollHeight
  const plant=card&&plantOf(card)
  // A bar that goes from the list once it's done plays its run first, in a copy that stays in its place for a second.
  const bar=card?.matches(RUN)&&!document.querySelector('.workbench[data-island=off]')?{copy:card.cloneNode(true) as HTMLElement,box:card.getBoundingClientRect(),row:card.closest('.swipe-row')?.parentElement??card.parentElement!}:null
  button.animate([{transform:'scale(1)'},{transform:'scale(.72)',offset:.3},{transform:'scale(1.22) rotate(8deg)',offset:.65},{transform:'none'}],{duration:420,easing:'ease-out'})
  const until=performance.now()+2500
  const settle=()=>{
   // Still on the list (a day in the Planner keeps what's done), maybe as a new element: the run plays right on it.
   const id=bar&&card?.dataset.entryId,here=id?[...document.querySelectorAll<HTMLElement>('#workspace-main '+RUN)].find(x=>x.dataset.entryId===id&&!x.classList.contains('alive-gone')):null
   if(here?.classList.contains('is-complete')){bloom(here,here.querySelector('.cozy-complete')??here,Number(bar?.copy.querySelector<HTMLElement>('.task-run')?.style.getPropertyValue('--at')||0));return}
   if(here){if(performance.now()<until)requestAnimationFrame(settle);return}
   if((card&&!card.isConnected)||document.getElementById('workspace-main')?.scrollHeight!==height){
    const wait=bar&&bar.row.isConnected?runOff(bar):0
    if(plant&&!wait)pick(plant)
    for(const [el,top] of was){
     if(!el.isConnected)continue
     const dy=top-el.getBoundingClientRect().top
     if(Math.abs(dy)>3&&Math.abs(dy)<700)el.animate([{transform:`translateY(${dy}px)`},{transform:'none'}],{duration:520,delay:wait,fill:'backwards',easing:SPRING})
    }
    return
   }
   if(performance.now()<until)requestAnimationFrame(settle)
  }
  requestAnimationFrame(settle)
 }

 // Text bars: the field gives a little with every key, KONO on its edge hops, and what KONO understood pops when it changes.
 let understood=''
 const typed=(e:Event)=>{
  const field=e.target as HTMLElement|null
  if(!field?.matches?.(FIELD)||!motionOn())return
  field.animate([{transform:'none'},{transform:'translateY(1.5px) scale(1.006,.985)'},{transform:'none'}],{duration:170,easing:'ease-out'})
  const form=field.closest('form')
  const kono=form?.querySelector('.qa-kono i')
  if(kono&&!kono.getAnimations().some(a=>a.id==='key')){const a=kono.animate([{translate:'0 0'},{translate:'0 -5px'},{translate:'0 0'}],{duration:240,easing:'ease-out'});a.id='key'}
  requestAnimationFrame(()=>{
   const says=form?.querySelector('.quick-add-preview'),now=(says?.querySelector('strong')?.textContent?.split(':')[0]??'')+'|'+(says?.querySelector('strong+span')?.textContent??'')
   if(says&&now!=='|'&&now!==understood)says.animate([{transform:'scale(.95) rotate(-.6deg)'},{transform:'scale(1.03) rotate(.4deg)',offset:.5},{transform:'none'}],{duration:320,easing:SPRING})
   understood=now
  })
 }
 document.addEventListener('click',click,true);document.addEventListener('input',typed,true)
 return()=>{pages.disconnect();live.disconnect();watcher.disconnect();cancelAnimationFrame(raf);document.removeEventListener('click',click,true);document.removeEventListener('input',typed,true)}
}

type Plant={k:string;x:number;y:number}
/** Where a card's plant stands, and which one it is. */
function plantOf(card:HTMLElement):Plant|null{
 const r=card.getBoundingClientRect(),big=card.querySelector<HTMLElement>('.quest-plant')
 if(!card.offsetWidth||document.querySelector('.workbench[data-island=off]'))return null
 if(big){const b=big.getBoundingClientRect();return {k:big.style.getPropertyValue('--k'),x:b.left,y:b.top}}
 return card.dataset.grow?{k:card.style.getPropertyValue('--k'),x:r.right-56,y:r.bottom-60}:null
}
/** A finished card that leaves the list lets its flower open where it stood, then hop off up the page. */
function pick({k,x,y}:Plant){
 const el=document.createElement('span')
 el.className='alive-bloom';el.setAttribute('aria-hidden','true')
 el.style.cssText=`left:${x}px;top:${y}px`;el.style.setProperty('--k',k||'5')
 document.body.appendChild(el)
 el.animate([
  {transform:'scale(.3,.2)',opacity:1},{transform:'scale(1.4) rotate(9deg)',offset:.2},{transform:'scale(1.1) rotate(-7deg)',offset:.34},{transform:'scale(1.2) rotate(5deg)',offset:.48},
  {transform:'translate(0,6px) scale(1.25,1)',offset:.6,opacity:1},{transform:'translate(-26px,-150px) scale(.9) rotate(-24deg)',opacity:0},
 ],{duration:1500,easing:'ease-in-out'}).finished.finally(()=>el.remove())
}

type Bar={copy:HTMLElement;box:DOMRect;row:Element}
/** KONO's dash along a bar: hop by hop to the plant, picking up the coins it passes, and the plant bursts into flower. */
function dash(card:HTMLElement,from:number,ms:number){
 const run=card.querySelector<HTMLElement>('.task-run'),kono=run?.querySelector('b')
 if(!run||!kono)return
 const far=(run.clientWidth-92)*(1-from),hops=Math.max(2,Math.round(far/46))
 const steps:Keyframe[]=[]
 for(let i=0;i<=hops;i++){
  const x=-far*(1-i/hops)
  steps.push({transform:`translate(${x}px,0) scale(1.14,.84)`,offset:i/hops})
  if(i<hops)steps.push({transform:`translate(${x+far/hops/2}px,-13px) scale(.92,1.1) rotate(9deg)`,offset:(i+.5)/hops})
 }
 kono.style.transition='none'
 kono.animate(steps,{duration:ms,easing:'linear',fill:'backwards'}).finished.finally(()=>{kono.style.transition=''})
 for(const coin of run.querySelectorAll<HTMLElement>('i')){
  const p=Number(coin.style.getPropertyValue('--p'))
  if(p<=from)continue
  coin.animate([{transform:'none',scale:1,opacity:1},{transform:'translateY(-20px) scale(1.5)',scale:1,opacity:1,offset:.6},{transform:'translateY(-30px) scale(.4)',scale:1,opacity:0}],{duration:420,delay:ms*(p-from)/(1-from),easing:'ease-out',fill:'both'})
 }
 run.animate([{transform:'scale(1,.1)'},{transform:'scale(1.4,1.35) rotate(8deg)',offset:.5},{transform:'scale(.95) rotate(-5deg)',offset:.78},{transform:'none'}],{duration:520,delay:ms*.86,easing:'ease-out',fill:'backwards',pseudoElement:'::after'})
}
/** A finished bar that has left the list: its copy plays the dash where it stood, then slips away. How long that takes. */
function runOff({copy,box,row}:Bar){
 const home=(row as HTMLElement),h=home.getBoundingClientRect(),from=Number(copy.querySelector<HTMLElement>('.task-run')?.style.getPropertyValue('--at')||0)
 if(getComputedStyle(home).position==='static')home.style.position='relative'
 copy.removeAttribute('data-entry-id');copy.inert=true;copy.setAttribute('aria-hidden','true');copy.setAttribute('data-live','')
 copy.dataset.grow='3';copy.classList.add('is-complete','alive-gone')
 const tick=copy.querySelector('.cozy-complete');tick?.setAttribute('aria-pressed','true');if(tick)tick.textContent='✓'
 copy.querySelector<HTMLElement>('.task-run')?.style.setProperty('--at','1')
 copy.style.setProperty('left',box.left-h.left-home.clientLeft+'px');copy.style.setProperty('top',box.top-h.top-home.clientTop+'px');copy.style.setProperty('width',box.width+'px')
 home.appendChild(copy)
 dash(copy,from,820)
 copy.animate([{transform:'none',opacity:1},{transform:'none',opacity:1,offset:.8},{transform:'scale(1.03,1.06)',opacity:1,offset:.88},{transform:'translateX(70px) scale(.9)',opacity:0}],{duration:1500,easing:'ease-in'}).finished.finally(()=>copy.remove())
 return 1400
}
/** Tapping the ground: KONO jumps. */
function jump(kono:Element|null){
 kono?.animate([{transform:'none'},{transform:'scale(1.2,.75)',offset:.15},{transform:'translateY(-26px) scale(.9,1.14) rotate(-10deg)',offset:.45},{transform:'scale(1.2,.76)',offset:.8},{transform:'none'}],{duration:560,easing:'ease-out'})
}

/** Green spreading/** Green spreading over the card from where it was ticked, and KONO's dash along it. */
function bloom(card:HTMLElement,from:Element,was:number){
 const c=card.getBoundingClientRect(),b=from.getBoundingClientRect(),at=`${b.left+b.width/2-c.left}px ${b.top+b.height/2-c.top}px`
 const wash=document.createElement('span')
 wash.className='alive-wash';wash.setAttribute('aria-hidden','true')
 card.appendChild(wash)
 wash.animate([{clipPath:`circle(0 at ${at})`,opacity:.75},{clipPath:`circle(${Math.ceil(c.width*1.1)}px at ${at})`,opacity:.6,offset:.6},{clipPath:`circle(${Math.ceil(c.width*1.1)}px at ${at})`,opacity:0}],{duration:900,easing:'ease-out'}).finished.finally(()=>wash.remove())
 dash(card,was,820)
}
