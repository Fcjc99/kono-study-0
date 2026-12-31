import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {EmailSignIn} from './AccountPanel'
import './landing.css'
import {CRITTERS,picture} from '../store/lanternIsles'
import {lightAt} from '../store/konoWorld'
import type {usePlannerRepository} from '../store/repository'
import type {FrontSea} from './world3d/frontSea'
type Store=ReturnType<typeof usePlannerRepository>

const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const order=(i:number)=>({'--i':i}) as CSSProperties
/** KONO's isles in 3D behind the page. The page is complete without it (a painted sky, sea and island), so it only
 * starts once everything else is there, and quietly stays away where 3D isn't available. */
function Sea({light}:{light:ReturnType<typeof lightAt>}){
 const canvas=useRef<HTMLCanvasElement>(null),[up,setUp]=useState(false)
 useEffect(()=>{
  let gone=false,raf=0,drawn=0,last=0,sea:FrontSea|null=null,seen=true;const el=canvas.current!,box=el.parentElement!,size=()=>sea?.resize(box.clientWidth,box.clientHeight),sized=new ResizeObserver(size)
  // Nothing is drawn while the sea is scrolled out of sight
  const watch=new IntersectionObserver(l=>{seen=l[0].isIntersecting});watch.observe(document.querySelector('.ln-hero')!)
  const lean=(e:PointerEvent)=>{if(sea&&e.pointerType==='mouse')sea.lean={x:e.clientX/innerWidth*2-1,y:e.clientY/innerHeight*2-1}};window.addEventListener('pointermove',lean)
  // Building it takes a moment, so it waits until the page has settled: the first tap is never held up by it.
  const settled=new Promise<void>(ok=>{window.setTimeout(()=>'requestIdleCallback' in window?window.requestIdleCallback(()=>ok(),{timeout:1500}):ok(),1100)})
  void settled.then(()=>gone?Promise.reject(new Error('left')):import('./world3d/frontSea')).then(({FrontSea})=>{
   if(gone)return
   sea=new FrontSea(el,light,still(),innerHeight>innerWidth*1.05);size();sized.observe(box)
   const frame=(t:number)=>{raf=requestAnimationFrame(frame);if(document.hidden||!seen||t-last<(still()?1000:28)&&drawn>2||!sea!.draw(t))return;last=t;if(++drawn===2)setUp(true)}
   raf=requestAnimationFrame(frame)
  }).catch(()=>undefined)
  return ()=>{gone=true;cancelAnimationFrame(raf);sized.disconnect();watch.disconnect();window.removeEventListener('pointermove',lean);sea?.dispose()}
 },[light])
 return <div className={'ln-sea'+(up?' is-up':'')} aria-hidden="true"><i className="ln-sun"/><i className="ln-cloud"/><i className="ln-cloud"/><img src="/landing/home-island.webp" alt=""/><i className="ln-swell"/><canvas ref={canvas}/></div>
}
/** A part of the page that comes to life the first time it's scrolled into view. */
function Reveal({className,children}:{className:string;children:ReactNode}){
 const ref=useRef<HTMLElement>(null),[on,setOn]=useState(false)
 useEffect(()=>{const w=new IntersectionObserver(l=>{if(l.some(e=>e.isIntersecting)){setOn(true);w.disconnect()}},{threshold:.12});w.observe(ref.current!);return()=>w.disconnect()},[])
 return <section ref={ref} className={'ln-part '+className+(on?' is-on':'')}>{children}</section>
}
/** A focus session, twenty-five minutes in ten seconds. */
function FastTimer(){
 const [left,setLeft]=useState(1500);useEffect(()=>{if(still())return;const t=window.setInterval(()=>setLeft(n=>n<=0?1500:n-13),90);return()=>window.clearInterval(t)},[])
 return <span className="ln-timer"><b>{String(Math.floor(Math.max(0,left)/60)).padStart(2,'0')}:{String(Math.max(0,left)%60).padStart(2,'0')}</b><i style={{'--p':1-Math.max(0,left)/1500} as CSSProperties}/></span>
}
/** The first screen for someone without a plan: the isles with KONO sailing between them, what KONO is, and the
 * email sign-in, then three small moving scenes of what you can do. */
export default function Landing({store,onUseDevice,onDemo}:{store:Store;onUseDevice:()=>void;onDemo:()=>void}){
 const card=useRef<HTMLDivElement>(null),[light]=useState(()=>document.documentElement.dataset.dark==='true'?'night':lightAt(new Date().getHours()))
 // Whatever comes next starts from its top, however far down this page it was opened from
 useEffect(()=>()=>window.scrollTo(0,0),[])
 const begin=()=>{card.current?.scrollIntoView({block:'center',behavior:still()?'auto':'smooth'});card.current?.querySelector<HTMLInputElement>('input[type=email]')?.focus({preventScroll:true})}
 return <main className={'onboarding landing is-'+light}>
  <Sea light={light}/>
  <section className="ln-hero">
   <div className="ln-copy">
    <p className="ln-brand" role="img" aria-label="KONO">{[...'KONO'].map((c,i)=><b key={i} style={order(i)} aria-hidden="true">{c}</b>)}</p>
    <h1 aria-label="Study a little. Grow an island."><span aria-hidden="true">{['Study','a','little.'].map((w,i)=><b key={i} style={order(i)}>{w}</b>)}</span><span aria-hidden="true">{['Grow','an','island.'].map((w,i)=><b key={i} style={order(i+3)}>{w}</b>)}</span></h1>
    <p className="ln-lede">Classes, homework and tests in one place, and a little world that grows every time you finish something.</p>
   </div>
   <div className="ln-card" ref={card}>
    <span className="ln-peek" aria-hidden="true"><i/></span>
    <h2>Start your island</h2>
    <p>No password. We email you a link, and your plan is there on every device.</p>
    <EmailSignIn store={store} button="Email me a link to start" onUseDevice={onUseDevice} requireTerms/>
    <p className="onboarding-demo ln-demo">Just looking around? <button type="button" className="landing-demo" onClick={onDemo}>Try a small demo instead <span aria-hidden="true">→</span></button> <small>The demo is saved on this device only.</small></p>
   </div>
  </section>
  <div className="ln-more">
   <svg className="ln-edge" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60V26C100 0 200 0 300 26s200 26 300 0 200-26 300 0 200 26 300 0v34z"/></svg>
   <Reveal className="ln-grow"><div className="ln-words"><h2>Finish your homework, watch it grow</h2><p>Tick something off and your island gets it straight away: a star on the study tree, taller crops, a new visitor at the dock.</p></div>
    <div className="ln-scene" aria-hidden="true"><img src="/landing/home-island.webp" alt="" loading="lazy"/><ul>{['Math worksheet','Read chapter 3','Study for biology'].map((t,i)=><li key={t} style={order(i)}><i><svg viewBox="0 0 20 20"><path d="m4 10.500 4 4 8-9"/></svg></i>{t}<em/></li>)}</ul></div></Reveal>
   <Reveal className="ln-focus"><div className="ln-scene" aria-hidden="true"><img src="/landing/campfire.webp" alt="" loading="lazy"/><FastTimer/></div>
    <div className="ln-words"><h2>Never study alone</h2><p>Set a timer and KONO reads beside you by the campfire. The longer you keep going, the more friends come and sit down.</p></div></Reveal>
   <Reveal className="ln-meet"><div className="ln-words"><h2>Then go and explore</h2><p>Fish, garden, decorate a house, and sail to three isles with {CRITTERS.length} animals to find and draw.</p></div>
    <div className="ln-parade" aria-hidden="true"><div>{[0,1].map(k=><span key={k}>{CRITTERS.filter(c=>!c.water).map((c,i)=><img key={c.id} src={picture(c.id)} alt="" loading="lazy" style={order(i)}/>)}</span>)}</div></div></Reveal>
   <div className="ln-end"><span className="ln-peek" aria-hidden="true"><i/></span><button type="button" className="ln-go" onClick={begin}>Start my island</button></div>
  </div>
 </main>
}
