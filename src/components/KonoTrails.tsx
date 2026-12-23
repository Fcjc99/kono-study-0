import {useCallback,useEffect,useRef,useState,type PointerEvent as Press} from 'react'
import './break-games.css'
import './kono-trails.css'
import GameScreen,{type GameResult} from './GameScreen'
import {GPX,LOOKS,PX,grumpArt,hills,popWord,terrain} from './trailArt'
import {GRUMPS,NO_INPUT,TRAILS,TREASURES,WORLD_H,maxPep,nearby,newWorld,readSave,saveOf,step,talk,trailLevel,trailOf,type Event,type Input,type TrailId,type World} from '../store/trails'
import {coinText} from '../store/konoCoins'
import {paintPose,type LookId} from '../store/konoLooks'
import {outfitBox,outfitSrcFor} from '../game/data/konoOutfits'
import {fx,startMusic,stopMusic,type Theme} from '../arcadeAudio'
import {gameSound} from '../konoSounds'
import {haptic} from '../game/haptics'

/** Pictures load once and are drawn when they've arrived. */
const pictures=new Map<string,HTMLImageElement>()
function picture(src:string):HTMLImageElement|null{
 let i=pictures.get(src)
 if(!i){i=new Image();i.src=src;pictures.set(src,i)}
 return i.complete&&i.naturalWidth?i:null
}
const MUSIC:Record<TrailId,Theme>={meadow:'candy',blossom:'meow',starry:'flow'}
const NIGHT=new Set(['bench','cottage','lantern','sign','tree-cherry','tree-round'])
const KEYS:Record<string,keyof Input>={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'jump',KeyC:'jump',KeyZ:'star',KeyX:'star',KeyJ:'star'}
type Pop={x:number;y:number;t:number;life:number;size:number;text:string;fill:[string,string]}
type Bit={x:number;y:number;vx:number;vy:number;t:number;life:number;color:string}
type Hud={at:TrailId;lv:number;have:number;need:number;pep:number;max:number;treasures:number;quest:number|null;done:boolean;near:'portal'|'friend'|null;to:string}
const hudOf=(w:World,treasures:number):Hud=>{
 const l=trailLevel(w.xp),n=nearby(w)
 return {at:w.at,lv:l.lv,have:l.have,need:l.need,pep:w.hero.pep,max:maxPep(l.lv),treasures,quest:w.quests[w.at]??null,done:w.done.includes(w.at),near:n?.kind??null,to:n?.kind==='portal'?trailOf(n.portal.to).name:''}
}
const GOLD:[string,string]=['#fff2a0','#ffb02e'],PINK:[string,string]=['#ffd3e4','#ff6fa5'],ORANGE:[string,string]=['#ffd27a','#ff6a2b'],VIOLET:[string,string]=['#e3d5ff','#9a6bff']

/** KONO Trails (rules in store/trails, art in trailArt): the side-view world outside KONO's island. Arrow keys
 * or the on-screen pad to walk and climb, Space to jump, Z to toss a star. Trail EXP and today's quests are
 * kept on this device; heading home turns what you did into a few coins, like an arcade round. */
export default function KonoTrails({who,today,look,outfit,sound,motion,onScore,onClose}:{
 who:string;today:string;look:LookId|null;outfit:string|null;sound:boolean;motion:boolean
 /** The coins this outing won (null once today's coin rounds are used up). */
 onScore:(score:number)=>number|null
 onClose:()=>void
}){
 const key='kono-trails:'+who
 const [start]=useState(()=>{let raw:string|null=null;try{raw=localStorage.getItem(key)}catch{/* private mode */}return newWorld(readSave(raw,today))})
 const world=useRef<World>(start),held=useRef<Input>({...NO_INPUT}),tapped=useRef<Partial<Input>>({}),canvas=useRef<HTMLCanvasElement>(null)
 const pops=useRef<Pop[]>([]),bits=useRef<Bit[]>([]),beam=useRef(0),fade=useRef(1),treasures=useRef(0),paid=useRef(false)
 const [hud,setHud]=useState<Hud>(()=>hudOf(start,0)),[say,setSay]=useState<{text:string;done:boolean}|null>(null),[result,setResult]=useState<GameResult|null>(null)
 const keep=useCallback(()=>{try{localStorage.setItem(key,JSON.stringify(saveOf(world.current,today)))}catch{/* this visit only */}},[key,today])

 const hear=useCallback((events:Event[])=>{
  const w=world.current,pop=(text:string,x:number,y:number,size:number,fill:[string,string],life=.9)=>pops.current.push({x,y,t:0,life,size,text,fill})
  const burst=(x:number,y:number,colors:string[],n:number)=>{if(motion)for(let i=0;i<n;i++){const a=i/n*Math.PI*2;bits.current.push({x,y,vx:Math.cos(a)*(90+Math.random()*90),vy:Math.sin(a)*(90+Math.random()*90)-60,t:0,life:.5+Math.random()*.3,color:colors[i%colors.length]})}}
  for(const e of events){
   if(e.type==='jump')fx('flap',sound)
   else if(e.type==='toss')fx('swap',sound)
   else if(e.type==='hit'){fx('match',sound,1);pop(String(e.n)+(e.crit?'!':''),e.x+(Math.random()-.5)*16,e.y-6,e.crit?34:25,e.crit?VIOLET:ORANGE);burst(e.x,e.y+14,['#ffe066','#fff'],e.crit?10:5)}
   else if(e.type==='cheer'){fx('star',sound,3);haptic('good');pop('+'+e.xp+' EXP',e.x,e.y-52,17,GOLD,1.2);burst(e.x,e.y,['#ffe066','#ff9ac0','#9fe6ff','#fff'],16)}
   else if(e.type==='pick'){fx('claim',sound);treasures.current++;pop('+1',e.x,e.y-34,18,GOLD,.7)}
   else if(e.type==='bump'){fx('thud',sound);haptic('warn');pop('-'+e.n,e.x,e.y,22,PINK)}
   else if(e.type==='tea')setSay({text:'KONO is all tuckered out. Tea break!',done:true})
   else if(e.type==='rested')setSay(null)
   else if(e.type==='portal'){fx('charge',sound);fade.current=1;setSay(null);pops.current=[];bits.current=[];keep()}
   else if(e.type==='talk'){setSay({text:e.text,done:e.done});gameSound(e.done?'coin':'place',sound);keep()}
   else if(e.type==='quest')pop(e.got>=e.n?'QUEST DONE!':e.got+' / '+e.n,w.hero.x,w.hero.y-92,e.got>=e.n?26:20,e.got>=e.n?GOLD:PINK,1.3)
   else if(e.type==='level'){fx('fanfare',sound);haptic('success');beam.current=1;pop('LEVEL UP!',w.hero.x,w.hero.y-120,38,GOLD,2);keep()}
  }
 },[keep,motion,sound])

 // The world runs while the screen is open (it stops by itself when the tab is hidden).
 useEffect(()=>{
  if(result)return
  const c=canvas.current,g=c?.getContext('2d');if(!c||!g)return
  let raf=0,last=performance.now(),left=0,shown='',ground:HTMLCanvasElement|null=null,far:HTMLCanvasElement|null=null,near:HTMLCanvasElement|null=null,at:TrailId|null=null,camX=world.current.hero.x,camY=world.current.hero.y
  const draw=(dt:number,now:number)=>{
   const w=world.current,h=w.hero,t=trailOf(w.at),k=LOOKS[t.id],time=now/1000
   if(at!==w.at){at=w.at;ground=terrain(t);far=hills(k.far,1.3,44);near=hills(k.near,4.1,26);camX=h.x;camY=h.y}
   const dpr=Math.min(2,window.devicePixelRatio||1),cw=c.clientWidth,ch=c.clientHeight
   if(!cw||!ch)return
   if(c.width!==Math.round(cw*dpr)||c.height!==Math.round(ch*dpr)){c.width=Math.round(cw*dpr);c.height=Math.round(ch*dpr)}
   const zoom=Math.max(ch/WORLD_H,cw/t.w,Math.min(ch/(ch<480?430:600),cw/430)),vw=cw/zoom,vh=ch/zoom
   const clamp=(v:number,max:number)=>Math.max(0,Math.min(Math.max(0,max),v))
   const ease=motion?Math.min(1,dt*7):1
   camX+=(h.x+h.face*50-camX)*ease;camY+=(h.y-camY)*ease
   const cx=clamp(camX-vw/2,t.w-vw),cy=clamp(camY-vh*.62,WORLD_H-vh)
   g.setTransform(zoom*dpr,0,0,zoom*dpr,0,0);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
   // Sky, sun or moon, stars, clouds and hills, each drifting at its own pace.
   const sky=g.createLinearGradient(0,0,0,vh);k.sky.forEach((s,i)=>sky.addColorStop(i/2,s));g.fillStyle=sky;g.fillRect(0,0,vw,vh)
   const sx=vw*.78-cx*.02,sy=vh*.2,halo=g.createRadialGradient(sx,sy,10,sx,sy,130);halo.addColorStop(0,k.glow);halo.addColorStop(.22,k.glow);halo.addColorStop(.24,k.night?'#cfd8ff33':'#fff6c966');halo.addColorStop(1,'#ffffff00');g.fillStyle=halo;g.fillRect(sx-130,sy-130,260,260)
   if(k.night)for(let i=0;i<46;i++){g.globalAlpha=motion?.45+.5*Math.abs(Math.sin(time*.8+i*1.7)):.8;g.fillStyle='#fff';const s=i%7===0?4:2;g.fillRect((i*173.3-cx*.04+4000)%vw,(i*97.7)%(vh*.62),s,s)}
   g.globalAlpha=k.night?.3:.95
   for(let i=0;i<6;i++){const im=picture('/garden/strip/cloud-'+(i%2?'b':'a')+'.webp');if(im){const cwid=150+i*22,span=vw+500;g.drawImage(im,((i*337+(motion?time*(6+i):0)-cx*(.08+i*.01))%span+span)%span-250,vh*(.08+(i*.13)%.42),cwid,cwid*im.naturalHeight/im.naturalWidth)}}
   g.globalAlpha=1;g.imageSmoothingEnabled=false
   for(const [layer,pace,y] of [[far,.18,vh-430+(WORLD_H-vh-cy)*.35],[near,.34,vh-370+(WORLD_H-vh-cy)*.6]] as const)if(layer){const lw=layer.width*PX,o=-((cx*pace)%lw);for(let x=o;x<vw;x+=lw)g.drawImage(layer,x,y,lw,layer.height*PX);g.fillStyle=layer===far?k.far:k.near;g.fillRect(0,y+layer.height*PX-1,vw,vh)}
   g.translate(-cx,-cy)
   const prop=(name:string,x:number,y:number,tall:number)=>{const im=picture('/garden/strip/'+name+(NIGHT.has(name)?name==='lantern'?'-afternoon':t.id==='starry'?'-night':'-afternoon':'')+'.webp');if(im){const wide=tall*im.naturalWidth/im.naturalHeight;g.imageSmoothingEnabled=true;g.drawImage(im,x-wide/2,y-tall+7,wide,tall)}}
   for(const d of t.decor)if(d.x>cx-200&&d.x<cx+vw+200){prop(d.img,d.x,d.y,d.h);if(k.night&&d.img==='lantern'){const lx=d.x+d.h*.13,ly=d.y-d.h*.56,l=g.createRadialGradient(lx,ly,2,lx,ly,90);l.addColorStop(0,'#ffe9a077');l.addColorStop(1,'#ffe9a000');g.fillStyle=l;g.fillRect(lx-90,ly-90,180,180)}}
   // Portals: a swirl of light with the next trail's name over it.
   for(const p of t.portals){
    const l=g.createLinearGradient(0,p.y-110,0,p.y);l.addColorStop(0,'#8fd8ff00');l.addColorStop(1,'#8fd8ffcc');g.fillStyle=l;g.fillRect(p.x-32,p.y-110,64,110)
    for(let i=0;i<3;i++){g.strokeStyle=['#fff','#bfe9ff','#c9b6ff'][i];g.lineWidth=5-i;g.globalAlpha=.9-i*.2;g.beginPath();g.ellipse(p.x,p.y-48,(26-i*6)*(motion?1+.08*Math.sin(time*3+i*2):1),44-i*9,0,0,Math.PI*2);g.stroke()}
    g.globalAlpha=1
    if(motion)for(let i=0;i<7;i++){const a=(time*.5+i/7)%1;g.globalAlpha=1-a;g.fillStyle='#fff';g.fillRect(p.x+Math.sin(i*5+time*2)*24,p.y-6-a*100,PX,PX)}
    g.globalAlpha=1
   }
   g.imageSmoothingEnabled=false
   if(ground)g.drawImage(ground,0,0,ground.width*PX,ground.height*PX)
   const tag=(text:string,x:number,y:number,color='#fff')=>{g.font='800 13px system-ui,sans-serif';const tw=g.measureText(text).width+14;g.fillStyle='rgba(29,26,43,.74)';g.beginPath();g.roundRect(x-tw/2,y,tw,19,5);g.fill();g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(text,x,y+10)}
   for(const p of t.portals)tag(trailOf(p.to).name,p.x,p.y-134,'#cfeeff')
   // The friend, with a "!" while there's something to ask or to hand in.
   const f=t.friend,fr=picture('/garden/friends/'+f.id+'.webp'),q=w.quests[t.id],bob=motion?Math.sin(time*2.2)*1.5:0
   if(fr)g.drawImage(fr,f.x-31,680-54+bob,62,54-bob)
   tag(f.name,f.x,688)
   if(!w.done.includes(t.id)){const ready=q!==undefined&&q>=t.quest.n;popWord(g,q===undefined||ready?'!':'?',f.x,600+(motion?Math.abs(Math.sin(time*3))*-9:0),42,ready||q===undefined?GOLD:['#eee','#b9b4c6'])}
   // Grumps, with a pep bar once they've been cheered at.
   for(const m of w.grumps){
    const kind=GRUMPS[m.kind],glad=m.gone>0,since=glad?9-m.gone:0
    if(glad&&since>.9)continue
    const hop=motion&&!glad&&Math.sin(time*7+m.plat*2+kind.w)>0,art=grumpArt(m.kind,glad,hop),aw=art.width*GPX,ah=art.height*GPX,lift=glad?since*60:hop?0:3
    g.globalAlpha=glad?Math.max(0,1-since/.9):1
    g.fillStyle='rgba(20,20,40,.22)';if(!glad){g.beginPath();g.ellipse(m.x,m.y+2,kind.w*.42,5,0,0,Math.PI*2);g.fill()}
    g.save();g.translate(m.x+(m.hit>0&&motion?Math.sin(now/16)*3:0),m.y+GPX-lift);if(m.dir<0)g.scale(-1,1);g.drawImage(art,-aw/2,-ah,aw,ah);g.restore();g.globalAlpha=1
    if(!glad&&m.pep<kind.pep){g.fillStyle='#1d1a2b';g.fillRect(m.x-24,m.y-kind.h-20,48,8);g.fillStyle='#ff6fa5';g.fillRect(m.x-22,m.y-kind.h-18,44*Math.max(0,m.pep/kind.pep),4)}
   }
   for(const d of w.drops){const im=picture('/garden/finds/'+d.what+'.webp');if(im&&(d.age<26||Math.sin(d.age*14)>0))g.drawImage(im,d.x-14,d.y-29+(motion&&d.y>=d.floor?Math.sin(time*4+d.x)*3:0),28,28)}
   // KONO: its own frames, stretched on the way up and squashed as it lands.
   const walking=Math.abs(h.vx)>30&&h.on!==null,frameNo=Math.floor(time*8)%2+1,side=h.face>0?'right':'left'
   const pose=h.tea>0?'tea':h.rope!==null?'walk-up-0'+(held.current.up||held.current.down?frameNo:1):h.on===null||walking||h.tossed>.1?'walk-'+side+'-0'+(h.on===null?1:frameNo):'idle'
   const im=picture(paintPose('/garden/kono/'+pose+'.webp',look))
   if(h.on!==null){g.fillStyle='rgba(20,20,40,.25)';g.beginPath();g.ellipse(h.x,h.y+2,22,5,0,0,Math.PI*2);g.fill()}
   if(im&&(h.safe<=0||h.safe>1.9||Math.floor(time*12)%2===0||!motion)){
    const size=im.naturalHeight>210?56/226:56/205,air=h.on===null&&h.rope===null?Math.max(-.12,Math.min(.14,-h.vy/4200)):motion?Math.sin(time*(walking?16:2.6))*.025:0
    g.save();g.translate(h.x,h.y+3);g.scale(size*(1-air*.6),size*(1+air));if(h.tossed>.18)g.rotate(h.face*.16);g.imageSmoothingEnabled=true
    g.drawImage(im,-im.naturalWidth/2,-im.naturalHeight)
    const box=outfit?outfitBox(pose,outfit):null,hat=box&&outfit?picture(outfitSrcFor(outfit,pose)):null
    if(hat&&box)g.drawImage(hat,-im.naturalWidth/2+box.x,-im.naturalHeight+box.y,box.w,box.h)
    g.restore()
   }
   tag('KONO',h.x,h.y+8)
   for(const s of w.stars){g.save();g.translate(s.x,s.y);g.rotate(time*14);g.beginPath();for(let i=0;i<10;i++){const r=i%2?5.5:13,a=i*Math.PI/5;g.lineTo(Math.sin(a)*r,-Math.cos(a)*r)}g.closePath();g.lineJoin='round';g.lineWidth=5;g.strokeStyle='#7a4a10';g.stroke();g.fillStyle='#ffe066';g.fill();g.restore()}
   if(beam.current>0){beam.current-=dt/1.8;const a=Math.max(0,Math.min(1,beam.current*2)),l=g.createLinearGradient(h.x-60,0,h.x+60,0);l.addColorStop(0,'#ffe06600');l.addColorStop(.5,'#fffbd9');l.addColorStop(1,'#ffe06600');g.globalAlpha=a*.85;g.fillStyle=l;g.fillRect(h.x-60,cy,120,h.y-cy);g.globalAlpha=1}
   for(const b of bits.current){b.t+=dt;b.vy+=420*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;g.globalAlpha=Math.max(0,1-b.t/b.life);g.fillStyle=b.color;g.fillRect(b.x-3,b.y-3,6,6)}
   bits.current=bits.current.filter(b=>b.t<b.life)
   for(const p of pops.current){p.t+=dt;const u=p.t/p.life,s=motion?u<.12?.5+u*6.2:u<.22?1.24-(u-.12)*2.4:1:1;g.globalAlpha=u>.7?Math.max(0,1-(u-.7)/.3):1;popWord(g,p.text,p.x,p.y-(motion?u*34:0),p.size*s,p.fill)}
   pops.current=pops.current.filter(p=>p.t<p.life);g.globalAlpha=1
   if(fade.current>0){fade.current=motion?Math.max(0,fade.current-dt*2.2):0;g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=`rgba(255,255,255,${fade.current})`;g.fillRect(0,0,cw,ch)}
  }
  const tick=(now:number)=>{
   raf=requestAnimationFrame(tick)
   const dt=Math.min(.1,(now-last)/1000);last=now;left+=dt
   const events:Event[]=[]
   while(left>=1/120){events.push(...step(world.current,{...held.current,...tapped.current},1/120));tapped.current={};left-=1/120}
   if(events.length)hear(events)
   draw(dt,now)
   const next=hudOf(world.current,treasures.current),line=JSON.stringify(next)
   if(line!==shown){shown=line;setHud(next)}
  }
  raf=requestAnimationFrame(tick)
  return ()=>cancelAnimationFrame(raf)
 },[hear,look,outfit,motion,result])

 useEffect(()=>{
  if(result)return
  const key=(e:KeyboardEvent)=>{
   const k=KEYS[e.code];if(!k||e.ctrlKey||e.metaKey||e.altKey)return
   // Tabbed to one of the screen's buttons: Space presses that button.
   if(e.code==='Space'&&e.target instanceof HTMLElement&&e.target.closest('button'))return
   e.preventDefault();held.current[k]=e.type==='keydown'
   if(e.type==='keydown'&&!e.repeat)tapped.current[k]=true
  }
  const drop=()=>{held.current={...NO_INPUT}}
  window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',drop)
  return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',drop);drop()}
 },[result])
 // The world has the keyboard from the start and gets it back after a click or a chat, so Space always jumps.
 const focus=useCallback(()=>canvas.current?.focus({preventScroll:true}),[])
 useEffect(()=>{
  if(result)return
  focus();window.addEventListener('click',focus)
  return ()=>window.removeEventListener('click',focus)
 },[focus,result])
 useEffect(()=>{if(result){stopMusic();return}startMusic(MUSIC[hud.at],sound)},[hud.at,sound,result])
 useEffect(()=>()=>{stopMusic();keep()},[keep])

 const bank=()=>{if(paid.current)return null;paid.current=true;keep();const n=Math.floor(world.current.score);return n>0?onScore(n):null}
 const home=()=>{
  const n=bank(),got=treasures.current,done=world.current.done.length
  setSay(null);setResult({emoji:'🧭',title:'Home again!',score:got+(got===1?' treasure':' treasures'),line:'Trail Lv. '+trailLevel(world.current.xp).lv+(done?' · '+done+' of '+TRAILS.length+' quests today':'')+'. The trails will be there next time.',won:got>0||undefined,coins:n?'+'+coinText(n)+' 🪙':null})
 }
 const again=()=>{world.current=newWorld(saveOf(world.current,today));treasures.current=0;paid.current=false;fade.current=1;setResult(null)}
 const quest=trailOf(hud.at).quest,name=GRUMPS[quest.kind].plural
 const pad=(k:keyof Input,label:string,face:string)=><button type="button" className={'tr-key is-'+k} aria-label={label} onPointerDown={(e:Press<HTMLButtonElement>)=>{e.preventDefault();try{e.currentTarget.setPointerCapture(e.pointerId)}catch{/* fine without */}held.current[k]=true;tapped.current[k]=true}} onPointerUp={()=>{held.current[k]=false}} onPointerCancel={()=>{held.current[k]=false}} onContextMenu={e=>e.preventDefault()}><span>{face}</span></button>
 return <GameScreen title="KONO Trails" game="trails" tone="trails" sound={sound} onEnd={home} onLeave={()=>{bank();onClose()}} result={result} onAgain={again}>
  <div className="trails" data-trail={hud.at}>
   <div className="tr-stage">
    <canvas ref={canvas} tabIndex={0} role="img" aria-label={'KONO on '+trailOf(hud.at).name+'. Arrow keys walk and climb, Space jumps, Z tosses a star.'}/>
    <p className="tr-place"><b>{trailOf(hud.at).name}</b><span><img src={'/garden/finds/'+TREASURES[5]+'.webp'} alt="Treasures"/> {hud.treasures}</span></p>
    {/* What you're doing here: today's quest, once it's been asked. */}
    {hud.quest!==null&&!hud.done&&<p className="tr-quest"><b>{trailOf(hud.at).friend.name}’s quest</b><span>{hud.quest>=quest.n?'All done! Go tell '+trailOf(hud.at).friend.name+'.':'Cheer up '+name+' '+hud.quest+' / '+quest.n}</span></p>}
    {!say&&hud.near&&<button type="button" className="tr-hint" onClick={()=>{if(hud.near==='friend')hear(talk(world.current));else tapped.current.up=true}}><kbd>↑</kbd> {hud.near==='friend'?'Talk to '+trailOf(hud.at).friend.name:'Go to '+hud.to}</button>}
    {say&&<div className="tr-say" role="status"><img src={hud.pep===0?'/garden/kono/tea.webp':'/garden/friends/'+trailOf(hud.at).friend.id+'.webp'} alt=""/><div><b>{hud.pep===0?'KONO':trailOf(hud.at).friend.name}</b><p>{say.text}</p></div><button type="button" onClick={()=>setSay(null)}>{say.done?'Okay':'I’m on it!'}</button></div>}
    <div className="tr-hud" role="group" aria-label="Trail stats"><span className="tr-lv"><small>Trail Lv.</small> {hud.lv}</span>
     {([['hp','PEP','Pep',hud.pep,hud.max],['exp','EXP','Trail experience',hud.have,hud.need]] as const).map(([id,tag,label,v,max])=><span key={id} className={'tr-bar is-'+id} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={v}><b aria-hidden="true">{tag}</b><span><i style={{width:v/max*100+'%'}}/><em aria-hidden="true">{v}/{max}</em></span></span>)}
    </div>
   </div>
   <div className="tr-pad" role="group" aria-label="Controls"><div className="tr-dirs">{pad('left','Left','◀')}{pad('up','Up: climb, talk or go through','▲')}{pad('down','Down','▼')}{pad('right','Right','▶')}</div><div className="tr-acts">{pad('star','Toss a star','★')}{pad('jump','Jump','JUMP')}</div></div>
   <p className="tr-help"><kbd>←</kbd><kbd>→</kbd> walk <kbd>↑</kbd><kbd>↓</kbd> climb, talk, portals <kbd>Space</kbd> jump <kbd>Z</kbd> toss a star</p>
  </div>
 </GameScreen>
}
