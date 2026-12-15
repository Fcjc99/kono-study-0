import {useEffect,useRef,useState,type ReactNode} from 'react'
import './kono-handheld.css'

/** KONO as a pocket pet: an egg-shaped handheld with a little two-tone pixel screen, a row of care icons
 * above and below it (the one KONO needs blinks), and three keys: A picks an icon, B does it, C goes back.
 * Every icon is also a button you can tap. The pixel KONO is made on the fly from KONO's own art, so it
 * always matches its color and pose. Cozy rules still hold: KONO never gets sick or runs away, and the
 * blinking icon just waits for you. */

export type HandheldNeed='hungry'|'sleepy'|'messy'|'lonely'|'bored'
export type HandheldProps={
 pose:string
 asleep:boolean
 meters:{full:number;happy:number;rested:number}
 clean:number
 stage:string
 days:number
 snacks:number
 need:HandheldNeed|null
 needLabel?:string
 lightsLabel:string|null
 say:ReactNode
 coins:ReactNode
 onFeed:(()=>void)|null
 onPlay:()=>void
 onClean:()=>void
 onLights:(()=>void)|null
 onPet:()=>void
 onTalk:()=>void
 onCard:()=>void
 beep:()=>void
 motion:boolean
}

type IconId='feed'|'play'|'clean'|'lights'|'pet'|'stats'|'talk'|'call'
const TOP:IconId[]=['feed','play','clean','lights'],BOTTOM:IconId[]=['pet','stats','talk','call']
const ALL=[...TOP,...BOTTOM]
const NAMES:Record<IconId,string>={feed:'Feed',play:'Play',clean:'Bath',lights:'Lights',pet:'Pet',stats:'How KONO is doing',talk:'Talk',call:'What KONO needs'}
const FOR_NEED:Record<HandheldNeed,IconId>={hungry:'feed',sleepy:'lights',messy:'clean',lonely:'pet',bored:'play'}

// 9×9 pixel icons, drawn like a handheld's printed icon strip.
const ICONS:Record<IconId,string[]>={
 feed:['....#....','...###...','..#####..','.#######.','.##...##.','##.....##','##.....##','#########','.........'],
 play:['...###...','.##...##.','.#.#.#.#.','#.#.#.#.#','#..#.#..#','#.#.#.#.#','.#.#.#.#.','.##...##.','...###...'],
 clean:['......##.','.....#..#','..##..##.','.#..#....','.#..#.##.','..##.#..#','.....#..#','.##...##.','#..#.....'],
 lights:['...###...','..#...#..','.#.....#.','.#.....#.','.#..#..#.','..#.#.#..','...###...','...###...','....#....'],
 pet:['.........','.##...##.','####.####','#########','#########','.#######.','..#####..','...###...','....#....'],
 stats:['.........','.......#.','.......#.','....#..#.','....#..#.','.#..#..#.','.#..#..#.','.#..#..#.','#########'],
 talk:['.#######.','#.......#','#.#.#.#.#','#.......#','.#######.','..#......','.#.......','.........','.........'],
 call:['...###...','...###...','...###...','...###...','...###...','.........','...###...','...###...','.........'],
}
const W=48,H=28
const FOOD=['.###.','#####','#.#.#','#####','.###.'],POOP=['..#..','.##..','.###.','#####'],HEART=['##.##','#####','.###.','..#..'],BALL=['.##.','####','####','.##.'],ZED=['####','..#.','.#..','####'],BANG=['#','#','#','.','#']

type Sprite={w:number;h:number;on:boolean[]}
const spriteCache=new Map<string,Promise<Sprite>>()
/** KONO's art turned into LCD pixels: dark where the art is dark or at its outline, clear elsewhere. */
function lcdSprite(src:string,height:number):Promise<Sprite>{
 const key=src+'@'+height
 let p=spriteCache.get(key)
 if(!p){
  p=new Promise<Sprite>((resolve,reject)=>{
   const img=new Image()
   img.onload=()=>{
    const c=document.createElement('canvas');c.width=img.width;c.height=img.height
    const g=c.getContext('2d',{willReadFrequently:true});if(!g){reject(new Error('no canvas'));return}
    g.drawImage(img,0,0)
    const full=g.getImageData(0,0,c.width,c.height).data
    let x0=c.width,y0=c.height,x1=0,y1=0
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(full[(y*c.width+x)*4+3]>40){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
    const bw=Math.max(1,x1-x0+1),bh=Math.max(1,y1-y0+1),h=height,w=Math.max(1,Math.round(bw*h/bh))
    const s=document.createElement('canvas');s.width=w;s.height=h
    const sg=s.getContext('2d',{willReadFrequently:true});if(!sg){reject(new Error('no canvas'));return}
    sg.imageSmoothingQuality='high';sg.drawImage(img,x0,y0,bw,bh,0,0,w,h)
    const d=sg.getImageData(0,0,w,h).data,solid=(x:number,y:number)=>x>=0&&y>=0&&x<w&&y<h&&d[(y*w+x)*4+3]>110
    const on:boolean[]=[]
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const i=(y*w+x)*4,lum=(.3*d[i]+.59*d[i+1]+.11*d[i+2])/255
     on.push(solid(x,y)&&(lum<.5||!solid(x+1,y)||!solid(x-1,y)||!solid(x,y+1)||!solid(x,y-1)))
    }
    resolve({w,h,on})
   }
   img.onerror=()=>reject(new Error('no art'))
   img.src=src
  })
  spriteCache.set(key,p)
 }
 return p
}

export default function KonoHandheld(p:HandheldProps){
 const [sel,setSel]=useState(0),[screen,setScreen]=useState<'home'|'stats'>('home')
 const [anim,setAnim]=useState<{kind:'eat'|'clean'|'pet'|'play';from:number}|null>(null)
 const [frame,setFrame]=useState(0),[sprite,setSprite]=useState<Sprite|null>(null)
 const canvas=useRef<HTMLCanvasElement>(null)
 const call=p.need?FOR_NEED[p.need]:null
 // The clock that moves the pixels (twice a second, like a real one); still when motion is off.
 useEffect(()=>{if(!p.motion)return;const t=window.setInterval(()=>setFrame(f=>f+1),500);return ()=>window.clearInterval(t)},[p.motion])
 useEffect(()=>{let live=true;lcdSprite(p.asleep?'/garden/kono/sleep.webp':p.pose,17).then(s=>{if(live)setSprite(s)}).catch(()=>undefined);return ()=>{live=false}},[p.pose,p.asleep])
 useEffect(()=>{if(!anim)return;const t=window.setTimeout(()=>setAnim(null),2200);return ()=>window.clearTimeout(t)},[anim])
 // Draw the screen.
 useEffect(()=>{
  const g=canvas.current?.getContext('2d');if(!g)return
  const dark='#27301f',light='#c4cf9f'
  g.clearRect(0,0,W,H)
  const lightsOff=p.asleep
  if(lightsOff){g.fillStyle=dark;g.fillRect(0,0,W,H)}
  const ink=lightsOff?light:dark
  const dot=(x:number,y:number)=>{g.fillStyle=ink;g.fillRect(x,y,1,1)}
  const bits=(rows:string[],x:number,y:number)=>rows.forEach((r,j)=>[...r].forEach((c,i)=>{if(c==='#')dot(x+i,y+j)}))
  const f=p.motion?frame:0
  const kono=(x:number,y:number,flip=false)=>{if(!sprite)return;for(let j=0;j<sprite.h;j++)for(let i=0;i<sprite.w;i++)if(sprite.on[j*sprite.w+i])dot(x+(flip?sprite.w-1-i:i),y+j)}
  const sw=sprite?.w??18,ground=H-2-(sprite?.h??17)
  if(lightsOff){
   kono(Math.round((W-sw)/2),ground)
   bits(ZED,W-12+(f%2),3-(f%2));if(f%2)bits(ZED,W-7,0)
   return
  }
  if(anim){
   const step=p.motion?Math.min(3,Math.max(0,frame-anim.from)):1
   if(anim.kind==='eat'){
    kono(8,ground+(f%2));const food=FOOD.map(r=>r.slice(0,Math.max(0,5-step*2)).padEnd(5,'.'));bits(food,30,H-8)
   }else if(anim.kind==='clean'){
    kono(Math.round((W-sw)/2),ground);for(let y=0;y<H;y++)if((y+f)%3===0)dot(Math.min(W-1,step*14+(y%2)),y)
    bits(['.#.','#.#','.#.'],6+step*10,4+(f%2)*2);bits(['.#.','#.#','.#.'],30-step*4,8-(f%2))
   }else if(anim.kind==='pet'){
    kono(Math.round((W-sw)/2),ground);bits(HEART,Math.round(W/2)+8,Math.max(0,8-step*3));if(step>0)bits(HEART,Math.round(W/2)-14,Math.max(0,11-step*3))
   }else{
    kono(10,ground-(f%2?2:0));const bx=34-((step+f)%3)*3,by=[14,6,2,8][(f+step)%4];bits(BALL,bx,by)
   }
   return
  }
  // Home: KONO pads back and forth along the bottom, a step at a time.
  const path=[0,2,4,6,4,2,0,-2,-4,-6,-4,-2],i=f%path.length,x=Math.round((W-sw)/2)+path[i],flip=i>=3&&i<9
  kono(x,ground+(f%2&&p.motion?1:0),flip)
  if(p.clean<45){bits(POOP,W-8,H-6);if(f%2)dot(W-6,H-8);else dot(W-5,H-9)}
  if(call&&f%2===0)bits(BANG,x+sw+1,ground-2)
 },[frame,sprite,anim,p.asleep,p.clean,p.motion,call])

 const can=(id:IconId)=>id==='feed'?!!p.onFeed&&!p.asleep:id==='lights'?!!p.onLights:id==='call'?!!call:id==='stats'||id==='talk'?true:!p.asleep
 const run=(id:IconId)=>{
  p.beep()
  setSel(ALL.indexOf(id))
  if(id==='stats'){setScreen(s=>s==='stats'?'home':'stats');return}
  setScreen('home')
  if(id==='call'){if(call)run(call);return}
  if(!can(id))return
  if(id==='feed'){p.onFeed?.();setAnim({kind:'eat',from:frame})}
  else if(id==='play'){p.onPlay();setAnim({kind:'play',from:frame})}
  else if(id==='clean'){p.onClean();setAnim({kind:'clean',from:frame})}
  else if(id==='pet'){p.onPet();setAnim({kind:'pet',from:frame})}
  else if(id==='lights')p.onLights?.()
  else if(id==='talk')p.onTalk()
 }
 const hearts=(v:number)=>{const n=Math.max(0,Math.min(4,Math.round(v/25)));return '♥'.repeat(n)+'♡'.repeat(4-n)}
 const icon=(id:IconId)=>{
  const k=ALL.indexOf(id),label=id==='lights'?(p.lightsLabel??'Lights'):id==='feed'&&p.snacks>0?'Feed ('+p.snacks+(p.snacks===1?' snack':' snacks')+')':id==='call'&&p.needLabel?'What KONO needs: '+p.needLabel:NAMES[id]
  return <button key={id} type="button" className={'hh-icon'+(k===sel?' is-sel':'')+(call===id||id==='call'&&call?' is-call':'')} aria-label={label} title={label} aria-disabled={!can(id)||undefined} aria-pressed={id==='stats'?screen==='stats':undefined} onClick={()=>run(id)}>
   <svg viewBox="0 0 9 9" width="22" height="22" aria-hidden="true" shapeRendering="crispEdges">{ICONS[id].flatMap((r,y)=>[...r].map((c,x)=>c==='#'?<rect key={x+'-'+y} x={x} y={y} width="1" height="1"/>:null))}</svg>
  </button>
 }
 return <div className="hh">
  <div className="hh-egg">
   <div className="hh-brand" aria-hidden="true">KONO<span>·</span>PAL</div>
   <div className="hh-bezel">
    <div className="hh-icons" role="toolbar" aria-label="Care">{TOP.map(icon)}</div>
    <div className={'hh-screen'+(p.asleep?' is-dark':'')} role="img" aria-label={p.asleep?'KONO is asleep with the lights off':'KONO on the little screen'+(call&&p.needLabel?'. It needs something: '+p.needLabel:'')}>
     <canvas ref={canvas} width={W} height={H}/>
     {screen==='stats'&&<div className="hh-stats" aria-hidden="true">
      <div><span>FULL</span><b>{hearts(p.meters.full)}</b></div>
      <div><span>HAPPY</span><b>{hearts(p.meters.happy)}</b></div>
      <div><span>CLEAN</span><b>{hearts(p.clean)}</b></div>
      <div><span>{p.stage.toUpperCase()}</span><b>{p.days}d</b></div>
     </div>}
    </div>
    <div className="hh-icons" role="toolbar" aria-label="More">{BOTTOM.map(icon)}</div>
   </div>
   <div className="hh-keys">
    <button type="button" className="hh-key" aria-label="A: pick the next icon" onClick={()=>{p.beep();setSel(s=>(s+1)%ALL.length)}}><i>A</i><small>Pick</small></button>
    <button type="button" className="hh-key is-b" aria-label={'B: '+NAMES[ALL[sel]]} onClick={()=>run(ALL[sel])}><i>B</i><small>Do</small></button>
    <button type="button" className="hh-key" aria-label="C: back" onClick={()=>{p.beep();setScreen('home');setAnim(null)}}><i>C</i><small>Back</small></button>
   </div>
  </div>
  {screen==='stats'&&<p className="sr-only" role="status">Full {Math.round(p.meters.full)}, happy {Math.round(p.meters.happy)}, clean {Math.round(p.clean)}. {p.stage}, {p.days} days old.</p>}
  <div className="hh-side">
   <div className="hh-say">{p.say}</div>
   <div className="hh-meta">{p.coins}<button type="button" className="hh-card" onClick={p.onCard}>Card view</button></div>
  </div>
 </div>
}
