import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type MouseEvent,type PointerEvent,type ReactNode,type RefObject} from 'react'
import {CRITTERS,MATERIAL_NAMES,TOYS,artSrc,picture,buriedToday,clue,lanternNeeds,litEvent,lookEvent,nextUp,pageEvent,pageToday,picksToday,ready,sketchEvent,sparks,spend,standAt,swapCost,whoIsOut,type Bag,type Hour,type Isle,type Material,type Need,type Out,type Point,type Progress} from '../../store/lanternIsles'
import type {CareEvent} from '../../store/konoCare'
import {findSrc} from '../../store/konoFinds'
import {friendSrc,type Friend} from '../../store/konoFriends'
import {VOICES} from '../../store/friendStories'
import {furnitureStock} from '../../store/konoShops'
import {coinText,type ShopItem} from '../../store/konoCoins'
import type {LookId} from '../../store/konoLooks'
import type {Light} from '../../store/konoWorld'
import {gameSound,playSfx} from '../../konoSounds'
import {haptic} from '../../game/haptics'
import KonoArt from '../KonoArt'
import Sketch,{type Mood} from './Sketch'
import Drawing from './Drawing'
import type {Art} from './strokes'
import Talk from './Talk'
import Walker,{type WalkerHandle,type Way} from './Walker'
import {ambience} from './islesSound'
import Veil from './Veil'
import type {IsleWorld} from '../world3d/isles3d'

export type Carry={bag:Bag;day:string;taken:string[]}
type Panel={kind:'talk';who:string;art?:string;text:ReactNode;diary?:boolean;actions?:{label:string;main?:boolean;onClick:()=>void}[];after?:()=>void}|{kind:'sketch';out:Out}|{kind:'lantern'}|{kind:'market'}|null
const SPEED=.2,ASPECT=.75
/** A tune in the forest: up the scale, one bounce at a time */
const SCALE=[1,1.125,1.25,1.333,1.5,1.667,1.875,2]
const still=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches
const at=(q:Point,extra?:CSSProperties):CSSProperties=>({left:q.x*100+'%',top:q.y*100+'%',zIndex:Math.round(q.y*1000),...extra})
const hopTo=(o:Out,hops:Record<string,number>)=>o.hops[(hops[o.critter.id]??0)%o.hops.length]
const an=(word:string)=>(/^[aeiou]/i.test(word)?'an ':'a ')+word

/** One isle, bigger than the screen: tap the ground (or use the arrow keys) and KONO walks there while the view
 * follows. Everything in it is a real button, so it can all be reached from a keyboard too. */
export default function IsleStage({isle,done,today,hour,light,log,tasks,carry,setCarry,coins,owned,neighbors,paint,outfit,sound,onEvent,onBuy,onArt,onMap,busy,escapeRef,photoRef,flat,onFlat}:{
 isle:Isle;done:Progress;today:string;hour:Hour;light:Light;log:CareEvent[];tasks:{done:boolean;completedAt?:string}[]
 carry:Carry;setCarry:(next:(c:Carry)=>Carry)=>void
 coins:number;owned:Map<string,number>;neighbors:Friend[]
 paint:LookId|null;outfit:string|null;sound:boolean
 onEvent:(e:CareEvent)=>void;onBuy:(item:ShopItem)=>void;onArt:(critter:string,art:Art)=>void;onMap:()=>void
 /** Something (the journal) is open over the isle, so keys don't walk KONO about. */
 busy:boolean
 /** Closes whatever card is open (Escape); false when there's nothing to close. */
 escapeRef:RefObject<(()=>boolean)|null>
 /** Takes a picture of the isle; none until it's drawn. */
 photoRef:RefObject<(()=>HTMLCanvasElement|null)|null>
 /** The painted isle instead of the 3D one, for a device that can't show that. */
 flat:boolean;onFlat:()=>void
}){
 const stage=useRef<HTMLDivElement>(null),world=useRef<HTMLDivElement>(null),kono=useRef<HTMLDivElement>(null),edges=useRef<HTMLDivElement>(null),walker=useRef<WalkerHandle>(null)
 const canvas=useRef<HTMLCanvasElement>(null),scene=useRef<IsleWorld|null>(null),[up,setUp]=useState(false)
 const [view,setView]=useState({w:0,h:0}),[panel,setPanel]=useState<Panel>(null),[mood,setMood]=useState<Mood>('calm')
 const [hops,setHops]=useState<Record<string,number>>({}),[gain,setGain]=useState<{key:number;art:string;text:string}|null>(null),[mark,setMark]=useState<{key:number;q:Point}|null>(null)
 const [dug,setDug]=useState(0),[lighting,setLighting]=useState(false),[shook,setShook]=useState<string|null>(null),[title,setTitle]=useState(true)
 const count=useRef(0)
 // The stick and the A button, as on KONO's island: A does what the nearest button does.
 const stick=useRef({x:0,y:0}),knob=useRef<HTMLDivElement>(null),nearest=useRef<HTMLElement|null>(null),[near,setNear]=useState<string|null>(null),[turns,setTurns]=useState(0)
 // Who's out is settled on arrival, so nobody vanishes the moment they've been sketched.
 const [out]=useState(()=>whoIsOut(isle,new Set(done.drawn.keys()),today,hour))
 const [start]=useState(()=>standAt(isle,{x:(isle.lantern.x+isle.ground[isle.ground.length-2].x)/2,y:.62}))
 const picks=useMemo(()=>picksToday(isle,today).filter(q=>!carry.taken.includes(isle.id+q.key)),[carry.taken,isle,today])
 const page=useMemo(()=>hour==='late'?null:pageToday(isle,done,today),[done,hour,isle,today]),buried=useMemo(()=>buriedToday(isle,log,today),[isle,log,today])
 const spark=useMemo(()=>sparks(isle,done,tasks,log),[done,isle,log,tasks]),needs=lanternNeeds(isle,done,carry.bag,spark),lit=done.lit.has(isle.id)

 // The world is always larger than the window, so there's somewhere to walk to.
 useLayoutEffect(()=>{const el=stage.current!;const read=()=>setView({w:el.clientWidth,h:el.clientHeight});read();const o=new ResizeObserver(read);o.observe(el);return()=>o.disconnect()},[])
 const W=Math.round(Math.max(view.w*1.18,view.h*1.16/ASPECT,860)),H=Math.round(W*ASPECT),size=Math.round(Math.max(74,W*.07))
 const place=useRef({q:start,to:null as Point|null,then:null as (()=>void)|null,cx:0,cy:0,fresh:true,look:null as Point|null}),keys=useRef(new Set<string>()),pad=useRef(0)
 useEffect(()=>{pad.current=panel?.kind==='sketch'?Math.min(view.h*.56,view.w<700?470:360):panel?Math.min(230,view.h*.3):0;const s=place.current,o=panel?.kind==='sketch'?panel.out:null,q=o?.hops[(hops[o.critter.id]??0)%o.hops.length];const w=flat?.6:.8;s.look=q?{x:q.x*w+s.q.x*(1-w),y:q.y*w+s.q.y*(1-w)}:null},[flat,hops,panel,view.h,view.w])
 useEffect(()=>{
  if(!view.w)return
  let raf=0,before=performance.now(),drawn=0,said:string|null=null;const s=place.current;s.fresh=true
  // Two on the same side stand one above the other
  let stood:[number,number][]=[]
  const edge=(b:HTMLElement,x:number,y:number)=>{
   const off=x<-10||x>view.w+10||y<20||y>view.h+30;b.style.visibility=off?'visible':'hidden'
   if(off){const ex=Math.min(view.w-34,Math.max(34,x));let ey=Math.min(view.h-(flat?120:178),Math.max(110,y));for(let k=0;k<stood.length;k++)if(stood.some(([a,c])=>Math.abs(a-ex)<48&&Math.abs(c-ey)<48))ey-=50;stood.push([ex,ey]);b.style.transform=`translate(${ex.toFixed(0)}px,${ey.toFixed(0)}px)`;b.style.setProperty('--turn',Math.atan2(y-ey,x-ex).toFixed(2)+'rad')}
  }
  const frame=(t:number)=>{
   const dt=Math.min(.05,(t-before)/1000);before=t
   let dx=0,dy=0;const k=keys.current,v=stick.current,push=Math.min(1,Math.hypot(v.x,v.y)),steer=push>.12
   if(steer){dx=v.x;dy=v.y;s.to=null;s.then=null}
   else if(k.size){dx=(k.has('ArrowRight')?1:0)-(k.has('ArrowLeft')?1:0);dy=(k.has('ArrowDown')?1:0)-(k.has('ArrowUp')?1:0);if(dx||dy){s.to=null;s.then=null}}
   else if(s.to){dx=s.to.x-s.q.x;dy=(s.to.y-s.q.y)*ASPECT}
   const far=Math.hypot(dx,dy)
   if(far>0){
    s.look=null
    const step=steer?SPEED*dt*Math.max(.35,push):k.size?SPEED*dt:still()?far:Math.min(far,SPEED*dt),next={x:s.q.x+dx/far*step,y:s.q.y+dy/far*step/ASPECT}
    s.q=steer||k.size?standAt(isle,next):next
    const way:Way=Math.abs(dx)>Math.abs(dy)*.8?(dx<0?'left':'right'):dy<0?'up':'down'
    walker.current?.walk(way)
    if(!steer&&!k.size&&far-step<.0015){const then=s.then;s.to=null;s.then=null;walker.current?.walk(null);then?.()}
   }else{
    walker.current?.walk(null)
    // Already there: whatever it came for happens all the same
    if(s.to){const then=s.then;s.to=null;s.then=null;then?.()}
   }
   const three=scene.current
   if(three){
    three.follow(s.q,s.look,pad.current);if(!document.hidden&&three.draw(t)){
     if(++drawn===2)setUp(true)
     let close:HTMLElement|null=null,gap=1.9
     for(const el of world.current?.children??[]){const b=el as HTMLElement,[kind,key]=(b.dataset.spot??'').split(':');if(!kind)continue;const p=three.spot(kind as Parameters<IsleWorld['spot']>[0],key,{x:Number(b.dataset.x),y:Number(b.dataset.y)}),to=`translate(${p.x.toFixed(0)}px,${p.y.toFixed(0)}px)`;if(b.style.transform!==to)b.style.transform=to;const tall=p.size.toFixed(0)+'px';if(b.style.getPropertyValue('--s')!==tall)b.style.setProperty('--s',tall)
      if(b instanceof HTMLButtonElement){const d=three.away(kind as Parameters<IsleWorld['spot']>[0],key,{x:Number(b.dataset.x),y:Number(b.dataset.y)});if(d<gap){gap=d;close=b}}}
     nearest.current=close;const says=(close as HTMLElement|null)?.getAttribute('aria-label')??null;if(says!==said){said=says;setNear(says)}
     stood=[];for(const el of edges.current?.children??[]){const b=el as HTMLElement,p=three.spot('being',b.dataset.key!,s.q);edge(b,p.x,p.y-p.size/2)}
    }
    raf=requestAnimationFrame(frame);return
   }
   const px=s.q.x*W,py=s.q.y*H,see=s.look??s.q,gx=Math.min(W-view.w,Math.max(0,see.x*W-view.w/2)),gy=Math.min(H-view.h+pad.current,Math.max(0,see.y*H-size*.4-(view.h-pad.current)/2)),ease=s.fresh||still()?1:1-Math.exp(-dt*4.5)
   s.cx+=(gx-s.cx)*ease;s.cy+=(gy-s.cy)*ease;s.fresh=false
   if(world.current)world.current.style.transform=`translate3d(${-s.cx.toFixed(1)}px,${-s.cy.toFixed(1)}px,0)`
   if(kono.current){kono.current.style.transform=`translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`;kono.current.style.zIndex=String(Math.round(s.q.y*1000)+1)}
   // Animals out of sight, not sketched yet: a pencil at the edge of the screen, on their side.
   stood=[];for(const el of edges.current?.children??[]){
    const b=el as HTMLElement;edge(b,Number(b.dataset.x)*W-s.cx,Number(b.dataset.y)*H-size*.35-s.cy)
   }
   raf=requestAnimationFrame(frame)
  }
  raf=requestAnimationFrame(frame)
  return ()=>cancelAnimationFrame(raf)
 },[H,W,flat,isle,size,view.h,view.w])
 // The isle in the round. The figures are drawn there; the buttons over them stay the page's, moved along each frame.
 const here=useRef({onFlat,lit,picks,buried,dug,view});useEffect(()=>{here.current={onFlat,lit,picks,buried,dug,view}})
 const [cast]=useState(()=>({critters:out.map(o=>({id:o.critter.id,at:o.hops[0]})),friends:neighbors.map((f,i)=>({id:f.id,at:[isle.digs[1],isle.digs[0]][i]}))}))
 useEffect(()=>{
  if(flat)return
  let gone=false
  void import('../world3d/isles3d').then(({IsleWorld})=>{
   if(gone)return
   const n=here.current,w=new IsleWorld({canvas:canvas.current!,isle,light,still:still(),look:paint,outfit,...cast,month:new Date().getMonth()});w.lay(n.picks,n.buried&&{at:n.buried.at,dug:n.dug});w.light(n.lit);w.resize(n.view.w,n.view.h);scene.current=w;if(import.meta.env.DEV)Object.assign(window,{__isle:w})
  }).catch(()=>{if(!gone)here.current.onFlat()})
  return ()=>{gone=true;scene.current?.dispose();scene.current=null}
 },[cast,flat,isle,light,outfit,paint])
 useEffect(()=>scene.current?.resize(view.w,view.h),[view])
 useEffect(()=>scene.current?.lay(picks,buried&&{at:buried.at,dug}),[buried,dug,picks])
 useEffect(()=>scene.current?.light(lit||lighting,lighting),[lighting,lit])
 useEffect(()=>scene.current?.mind(Object.fromEntries(out.map(o=>[o.critter.id,hopTo(o,hops)])),panel?.kind==='sketch'?panel.out.critter.id:null,mood),[hops,mood,out,panel])
 useEffect(()=>{photoRef.current=()=>scene.current?.photo()??null;return()=>{photoRef.current=null}},[photoRef])
 const pose=(name:string)=>{walker.current?.pose(name);if(name==='excited'||name==='happy')scene.current?.rejoice()}
 const walk=useCallback((q:Point,then?:()=>void)=>{const s=place.current;s.to=standAt(isle,q);s.then=then??null;walker.current?.pose(null)},[isle])
 /** Walks up beside something, then does it. */
 const visit=(q:Point,then:()=>void,gap=.072)=>{setPanel(null);const from=place.current.q;walk({x:q.x+(from.x<q.x?-gap:gap),y:q.y+.012},then)}
 const press=useCallback(()=>{const b=nearest.current;if(b?.isConnected)b.click();else if(scene.current){scene.current.hop();gameSound('score',sound)}},[sound])
 useEffect(()=>{
  const k=keys.current;if(busy||panel){k.clear();stick.current={x:0,y:0};return}
  const names:Record<string,string>={w:'ArrowUp',a:'ArrowLeft',s:'ArrowDown',d:'ArrowRight'}
  const down=(e:KeyboardEvent)=>{if((e.key===' '||e.key==='e')&&!e.repeat&&!(e.target as Element).closest?.('button')&&scene.current){e.preventDefault();press();return}const n=names[e.key.toLowerCase()]??e.key;if(n.startsWith('Arrow')&&!e.metaKey&&!e.ctrlKey){e.preventDefault();k.add(n)}},up=(e:KeyboardEvent)=>k.delete(names[e.key.toLowerCase()]??e.key),off=()=>k.clear()
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',off)
  return ()=>{k.clear();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',off)}
 },[busy,panel,press])
 useEffect(()=>sound?ambience(isle.id):undefined,[isle.id,sound])
 useEffect(()=>{const t=window.setTimeout(()=>setTitle(false),3200);return()=>window.clearTimeout(t)},[])
 useEffect(()=>{if(!gain)return;const t=window.setTimeout(()=>setGain(null),1700);return()=>window.clearTimeout(t)},[gain])

 const pop=(art:string,text:string)=>{haptic('tap');gameSound('score',sound,2);setGain({key:++count.current,art,text})}
 const add=(m:Material,n:number,key?:string)=>setCarry(c=>({...c,bag:{...c.bag,[m]:Math.min(99,(c.bag[m]??0)+n)},taken:key?[...c.taken,key]:c.taken}))
 const talk=(who:string,text:ReactNode,more:Partial<Extract<Panel,{kind:'talk'}>>={})=>{gameSound('place',sound);setPanel({kind:'talk',who,text,...more})}
 const ground=(e:MouseEvent<HTMLDivElement>)=>{
  const r=e.currentTarget.getBoundingClientRect(),three=scene.current,spot=three?three.tapped(e.clientX-r.left,e.clientY-r.top):null;if(three&&!spot)return
  const q=standAt(isle,spot??{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height})
  if(panel?.kind==='sketch')return
  if(three?.rustle(e.clientX-r.left,e.clientY-r.top)){haptic('tap');gameSound('place',sound);return}
  setPanel(null);setMark({key:++count.current,q});walk(q)
 }
 const take=(q:(typeof picks)[number])=>{add(q.material,1,isle.id+q.key);pop(picture('m-'+q.material),'+1 '+MATERIAL_NAMES[q.material][0])}
 const meet=(o:Out)=>{pose('question');setMood('calm');setPanel({kind:'sketch',out:o})}
 const drew=(o:Out,art:Art|null)=>{
  const fresh=!done.drawn.has(o.critter.id);if(fresh)onEvent(sketchEvent(o.critter,new Date()));pose('excited')
  if(art)onArt(o.critter.id,art)
  talk(o.critter.name,<>{art&&<Drawing art={art} label={'Your drawing of the '+o.critter.name.toLowerCase()}/>}<p>{o.critter.note}</p><p className="talk-small">{art?(fresh?'Your drawing is in the field journal now.':'Your new drawing is in the field journal.'):fresh?'It’s in the field journal now.':'Another lovely one for the journal.'}</p></>,{art:picture(o.critter.id)})
 }
 const poke=(id:string)=>{
  const c=isle.curios.find(x=>x.id===id)!;setShook(id);scene.current?.shake(id);window.setTimeout(()=>setShook(null),600)
  if(page?.curio===id){onEvent(pageEvent(isle.id,page.n,new Date()));haptic('success');pose('read');talk('A page from Wren’s diary',<p>{isle.pages[page.n-1]}</p>,{art:picture('page'),diary:true});return}
  const key=isle.id+'-'+id,first=!carry.taken.includes(key),m=isle.materials[c.id.length%2]
  if(first)add(m,1,key)
  talk(c.name[0].toUpperCase()+c.name.slice(1),<><p>{c.lines[first?0:1]}</p>{first&&<p className="talk-small">KONO found {an(MATERIAL_NAMES[m][0])} there.</p>}</>,{art:first?picture('m-'+m):undefined})
 }
 const dig=()=>{
  if(!buried)return
  haptic('tap');gameSound('place',sound);pose('happy')
  if(dug<2){setDug(dug+1);return}
  onEvent(lookEvent(isle.id,today,buried.find.id,new Date()));haptic('success');gameSound('big',sound)
  talk('Buried treasure',<p>KONO dug up {an(buried.find.name.toLowerCase())}! It’s in Decorate, under Finds.</p>,{art:findSrc(buried.find.id)})
 }
 const keeper=()=>{
  const k=isle.keeper,n=count.current++
  const text=lit&&n%2===0?k.thanks:k.lines[n%(lit?2:k.lines.length)]
  talk(k.name,<p>{text}</p>,{art:picture(k.id),actions:[{label:'See the stall',main:true,onClick:()=>setPanel({kind:'market'})}]})
 }
 const greet=(f:Friend)=>{
  const tip=CRITTERS.find(c=>c.isle===isle.id&&!done.drawn.has(c.id)&&!out.some(o=>o.critter.id===c.id)),n=count.current++,chats=VOICES[f.id].chats
  talk(f.name,<p>{tip&&n%2===0?'I came over on the early boat. Psst: '+an(tip.name.toLowerCase())+' lives around here. '+clue(tip).join(', ')+'.':chats[n%chats.length]}</p>,{art:picture('f-'+f.id)})
 }
 const light_=()=>{
  const cost:Bag={[isle.materials[0]]:isle.needs.first,[isle.materials[1]]:isle.needs.second},left=spend(carry.bag,cost)
  if(!left||!ready(needs))return
  setCarry(c=>({...c,bag:spend(c.bag,cost)??c.bag}));setPanel(null);setLighting(true);pose('excited');haptic('success');gameSound('start',sound)
  onEvent(litEvent(isle.id,new Date()))
  window.setTimeout(()=>gameSound('win',sound),still()?0:900)
  window.setTimeout(()=>{setLighting(false);talk('The lantern is lit',<p>{isle.after}</p>,{art:picture('lantern-lit'),actions:[{label:'Look at the map',main:true,onClick:onMap}]})},still()?300:3600)
 }
 // Something to play with on each isle. Nothing is kept; it's just for fun.
 const toy=()=>{
  const w=scene.current;if(!w)return
  const {n,done:cheer}=w.play();setTurns(isle.id==='beach'?n:1);haptic(cheer?'success':'tap')
  if(isle.id==='beach'){gameSound(cheer?'big':'place',sound);if(cheer)setGain({key:++count.current,art:picture('m-shell'),text:'What a castle!'})}
  else if(isle.id==='forest'){playSfx('pop',sound,SCALE[n]);if(cheer)setGain({key:++count.current,art:picture('m-mushroom'),text:'Everybody bounce!'})}
  else gameSound('start',sound)
 }
 const toyName=isle.id==='beach'?['Build a sandcastle','Keep building the sandcastle','Finish the sandcastle','Jump on the sandcastle'][turns]:isle.id==='forest'?turns?'Bounce again':'Bounce on the big mushroom':turns?'Skate again':'Skate on the ice'
 const lean=(e:PointerEvent<HTMLDivElement>)=>{const r=e.currentTarget.getBoundingClientRect(),rad=r.width/2,x=(e.clientX-r.left-rad)/rad,y=(e.clientY-r.top-rad)/rad,d=Math.max(1,Math.hypot(x,y));stick.current={x:x/d,y:y/d};if(knob.current)knob.current.style.transform=`translate(${(x/d*rad*.55).toFixed(1)}px,${(y/d*rad*.55).toFixed(1)}px)`}
 const letGo=()=>{stick.current={x:0,y:0};if(knob.current)knob.current.style.transform=''}
 const shut=()=>{const after=panel?.kind==='talk'?panel.after:undefined;setPanel(null);setMood('calm');walker.current?.pose(null);after?.();stage.current?.focus({preventScroll:true})}
 useLayoutEffect(()=>{escapeRef.current=()=>{if(!panel)return false;shut();return true};return()=>{escapeRef.current=null}})
 const tip=nextUp(isle,done,needs,out,!!page),dark=light==='night'?1:light==='day'?0:.55
 return <div className={'stage is-'+isle.id+' light-'+light+(lit||lighting?' has-light':'')+(lighting?' is-lighting':'')+(panel?' has-panel':'')+(flat?'':' is-3d')} ref={stage} tabIndex={-1}>
  {!flat&&<><canvas ref={canvas} className="isle-canvas" aria-hidden="true"/><Veil up={up} paint={paint}/></>}
  <div className="world" ref={world} onFocus={e=>{const b=e.target;if(!panel&&b instanceof HTMLButtonElement&&b.matches(':focus-visible'))place.current.look={x:parseFloat(b.style.left)/100,y:parseFloat(b.style.top)/100}}} style={{width:flat?W:'100%',height:flat?H:'100%',visibility:view.w?'visible':'hidden',['--w' as string]:W+'px',['--lx' as string]:isle.lantern.x*100+'%',['--ly' as string]:(isle.lantern.y-.09)*100+'%'}}>
   <div className="ground" onClick={ground}>{flat&&<><img src={'/garden/world/land-'+isle.id+'.webp'} alt="" draggable={false}/><img src={'/garden/world/land-'+isle.id+'.webp'} alt="" draggable={false}/></>}</div>
   {mark&&<i key={mark.key} className="mark" data-spot="dig:mark" data-x={mark.q.x} data-y={mark.q.y} style={at(mark.q)}/>}
   {isle.curios.map(c=><button type="button" key={c.id} data-spot={'curio:'+c.id} data-x={c.at.x} data-y={c.at.y} className={'curio'+(shook===c.id?' is-shook':'')+(page?.curio===c.id?' has-page':'')+(carry.taken.includes(isle.id+'-'+c.id)&&page?.curio!==c.id?' is-seen':'')} style={at(c.at)} aria-label={'Look at '+c.name} onClick={()=>visit(c.at,()=>poke(c.id),0)}><i/></button>)}
   {picks.map(q=><button type="button" key={q.key} data-spot="pick" data-x={q.at.x} data-y={q.at.y} className="pick" style={at(q.at)} aria-label={'Pick up the '+MATERIAL_NAMES[q.material][0]} onClick={()=>visit(q.at,()=>take(q),0)}>{flat&&<img src={artSrc('m-'+q.material)} alt=""/>}</button>)}
   {buried&&<button type="button" data-spot="dig" data-x={buried.at.x} data-y={buried.at.y} className="pick is-dig" style={at(buried.at)} aria-label={dug?'Keep digging':'Dig here'} onClick={()=>visit(buried.at,dig,.045)}>{flat&&<img src={artSrc('dig')} alt="" style={{scale:String(1+dug*.35)}}/>}</button>}
   {!flat&&up&&<button type="button" data-spot="toy" data-x={TOYS[isle.id].x} data-y={TOYS[isle.id].y} className="toy" style={at(TOYS[isle.id])} aria-label={toyName} onClick={()=>visit(TOYS[isle.id],toy,isle.id==='beach'&&turns<3?.055:0)}/>}
   <button type="button" data-spot="lamp" data-x={isle.lantern.x} data-y={isle.lantern.y} className="post" style={at(isle.lantern)} aria-label={lit?'The lantern, lit':'The old lantern'} onClick={()=>visit(isle.lantern,()=>lit?talk('The lantern',<p>It hums a little when you stand close. Warm, like a kettle.</p>,{art:picture('lantern-lit')}):setPanel({kind:'lantern'}),.07)}>{flat&&<img src={artSrc(lit||lighting?'lantern-lit':'lantern-out')} alt=""/>}{!lit&&!lighting&&ready(needs)&&<b aria-hidden="true">!</b>}</button>
   <button type="button" data-spot="stall" data-x={isle.stall.x} data-y={isle.stall.y} className="stall" style={at(isle.stall)} aria-label="The stall" onClick={()=>visit(isle.stall,()=>setPanel({kind:'market'}),0)}/>
   <button type="button" data-spot="being:keeper" className="being is-keeper" style={at(isle.keeper.at)} aria-label={'Talk to '+isle.keeper.name} onClick={()=>visit(isle.keeper.at,keeper)}>{flat&&<img src={artSrc(isle.keeper.id)} alt=""/>}<small>{isle.keeper.name}</small></button>
   {neighbors.map((f,i)=>{const q=[isle.digs[1],isle.digs[0]][i];return <button type="button" key={f.id} data-spot={'being:friend-'+f.id} className="being is-friend" style={at(q)} aria-label={'Talk to '+f.name} onClick={()=>visit(q,()=>greet(f))}>{flat&&<img src={friendSrc(f.id)} alt=""/>}<small>{f.name.split(' ')[0]}</small></button>})}
   {out.map((o,i)=>{const on=panel?.kind==='sketch'&&panel.out===o,q=hopTo(o,hops);return <button type="button" key={o.critter.id} data-spot={'being:'+o.critter.id} className={'critter is-'+o.critter.id+(o.critter.water?' is-water':'')+(o.critter.fly?' is-fly':'')+(on?' is-'+mood:'')} style={at(q,{animationDelay:i*-.7+'s'})} aria-label={(done.drawn.has(o.critter.id)?'Sketch the '+o.critter.name.toLowerCase()+' again':'Sketch the '+o.critter.name.toLowerCase())} onClick={()=>visit(q,()=>meet(o),.1)}>
    {flat&&<img src={artSrc(o.critter.id)} alt=""/>}{on&&mood!=='calm'?<b className="critter-mind" aria-hidden="true">{mood==='ears'?'?':'!'}</b>:!on&&!done.drawn.has(o.critter.id)&&<b className="critter-new" aria-hidden="true"><img src={picture('pencil')} alt=""/></b>}
   </button>})}
   <div className="kono" data-spot="kono" ref={kono}>{flat&&<Walker ref={walker} paint={paint} outfit={outfit} size={size}/>}{gain&&<span key={gain.key} className="gain" role="status"><img src={gain.art} alt=""/>{gain.text}</span>}</div>
   {flat&&<><div className="shade" style={{opacity:lighting?1:dark}} aria-hidden="true"/>
   {(lit||lighting)&&<div className="halo" style={{left:isle.lantern.x*100+'%',top:(isle.lantern.y-.11)*100+'%'}} aria-hidden="true"/>}
   <div className="air" aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:(i*37%100)+'%',top:(i*53%90)+'%',animationDelay:-i*1.3+'s',animationDuration:7+i%5*1.6+'s'}}/>)}</div></>}
  </div>
  {!panel&&!lighting&&<div className="edges" ref={edges}>{out.filter(o=>!done.drawn.has(o.critter.id)).map(o=>{const q=hopTo(o,hops);return <button type="button" key={o.critter.id} tabIndex={-1} aria-hidden="true" data-key={o.critter.id} data-x={q.x} data-y={q.y} onClick={()=>visit(q,()=>meet(o),.1)}><img src={picture('pencil')} alt=""/></button>})}</div>}
  {!flat&&up&&!panel&&!lighting&&<div className="pad" aria-hidden="true">
   <div className="pad-stick" onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);lean(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))lean(e)}} onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo}><div className="pad-knob" ref={knob}/></div>
   <button type="button" tabIndex={-1} className="pad-act" onPointerDown={e=>e.preventDefault()} onClick={press}><span>{near??'Hop'}</span><b>A</b></button>
  </div>}
  {title&&<div className="isle-title" role="status"><b>{isle.name}</b><span>{isle.hello}</span></div>}
  {!panel&&!lighting&&<p className="isle-next">{hour==='late'?'It’s late, and everyone here is asleep. The isles will keep until tomorrow.':tip}</p>}
  {panel?.kind==='talk'&&<Talk who={panel.who} art={panel.art} diary={panel.diary} actions={panel.actions} close={shut}>{panel.text}</Talk>}
  {panel?.kind==='sketch'&&<Sketch key={panel.out.critter.id} critter={panel.out.critter} sound={sound} onMood={setMood} onSpook={()=>setHops(h=>({...h,[panel.out.critter.id]:(h[panel.out.critter.id]??0)+1}))} onDone={art=>drew(panel.out,art)} onStop={shut}/>}
  {panel?.kind==='lantern'&&<LanternCard needs={needs} name={isle.name} onLight={light_} close={shut}/>}
  {panel?.kind==='market'&&<Market isle={isle} bag={carry.bag} coins={coins} owned={owned} close={shut} onCoins={item=>{gameSound('coin',sound);onBuy(item)}} onSwap={(item,cost)=>{const left=spend(carry.bag,cost);if(!left)return;setCarry(c=>({...c,bag:spend(c.bag,cost)??c.bag}));gameSound('coin',sound);onBuy({...item,price:0})}}/>}
 </div>
}

function LanternCard({needs,name,onLight,close}:{needs:Need[];name:string;onLight:()=>void;close:()=>void}){
 const all=ready(needs)
 return <section className="sheet lantern-card" aria-label="The old lantern">
  <header><h2>The old lantern</h2><button type="button" className="isles-x" aria-label="Close" onClick={close}>×</button></header>
  <p>{all?'It has everything it needs. Strike the match.':'It went dark a long time ago. Here’s what it needs to shine over '+name+' again.'}</p>
  <ul>{needs.map(n=><li key={n.id} className={n.have>=n.of?'is-met':''}>
   {n.material?<img src={picture('m-'+n.material)} alt=""/>:n.id==='sketches'?<img src={picture('pencil')} alt=""/>:<KonoArt e="✨"/>}
   <span>{n.label[0].toUpperCase()+n.label.slice(1)}</span><b>{n.have} of {n.of}</b></li>)}</ul>
  <button type="button" className="is-main" disabled={!all} onClick={onLight}>Light the lantern</button>
 </section>
}

function Market({isle,bag,coins,owned,onCoins,onSwap,close}:{isle:Isle;bag:Bag;coins:number;owned:Map<string,number>;onCoins:(item:ShopItem)=>void;onSwap:(item:ShopItem,cost:Bag)=>void;close:()=>void}){
 return <section className="sheet market" aria-label={isle.keeper.name+'’s stall'}>
  <header><img src={picture(isle.keeper.id)} alt=""/><h2>{isle.keeper.name}’s stall</h2><button type="button" className="isles-x" aria-label="Close the stall" onClick={close}>×</button></header>
  <p>Furniture for KONO’s house you won’t find anywhere else. Pay in coins, or trade what you’ve picked up.</p>
  <ul>{furnitureStock(isle.id).map(item=>{const cost=swapCost(isle,item.price),list=Object.entries(cost) as [Material,number][],can=!!spend(bag,cost),have=owned.get(item.id)??0
   return <li key={item.key}><img src={item.img} alt="" loading="lazy"/><div><b>{item.name}</b>{have>0&&<small>You have {have}</small>}</div>
    <button type="button" disabled={coins<item.price} aria-label={'Buy the '+item.name.toLowerCase()+' for '+coinText(item.price)} onClick={()=>onCoins(item)}><KonoArt e="🪙"/> {item.price}</button>
    <button type="button" disabled={!can} aria-label={'Trade '+list.map(([m,n])=>n+' '+MATERIAL_NAMES[m][n===1?0:1]).join(' and ')+' for the '+item.name.toLowerCase()} onClick={()=>onSwap(item,cost)}>{list.map(([m,n])=><span key={m}><img src={picture('m-'+m)} alt=""/>{n}</span>)}</button></li>})}</ul>
 </section>
}
