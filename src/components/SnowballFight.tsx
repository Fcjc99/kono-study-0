import {useEffect,useImperativeHandle,useRef,useState,type Ref} from 'react'
import {ballAt,FROM,newRound,secondsLeft,step,targetAt,toss,upness,type Round,type Target} from '../store/snowball'
import {gameSound} from '../konoSounds'
import {fx} from '../arcadeAudio'
import {vibrate} from '../game/haptics'
import type {GameHandle} from './GameScreen'

const W=440,H=600 // drawn at 2× for sharpness

/** KONO's Snowball Fight (rules in store/snowball): a snowy evening field with six snow forts. Snowmen pop
 * up; tap one (or press 1–6) to lob a snowball from KONO's paws. Golden snowmen are worth five; the
 * penguins are friends. 45 seconds a round. */
export default function SnowballFight({ref,best,sound,onEnd}:{ref:Ref<GameHandle>;best:number|null;sound:boolean;onEnd:(score:number,hits:number,streak:number)=>void}){
 const [first]=useState<Round>(()=>newRound())
 const round=useRef<Round>(first),canvas=useRef<HTMLCanvasElement>(null),kono=useRef<{happy:HTMLImageElement;cheer:HTMLImageElement}|null>(null)
 const [hud,setHud]=useState({score:0,left:45,streak:0}),[over,setOver]=useState(false),[thrown,setThrown]=useState(false)
 const ended=useRef(false),onEndRef=useRef(onEnd),soundRef=useRef(sound),cheer=useRef(0),flakes=useRef<{x:number;y:number;s:number}[]>([])
 useEffect(()=>{onEndRef.current=onEnd;soundRef.current=sound},[onEnd,sound])
 const done=()=>{if(ended.current)return;ended.current=true;const r=round.current;onEndRef.current(r.score,r.hits,r.best)}
 useImperativeHandle(ref,()=>({end:done}),[])
 const throwAt=(x:number,y:number)=>{const before=round.current;if(before.over)return;const next=toss(before,x,y);if(next===before)return;round.current=next;setThrown(true);fx('flap',soundRef.current)}
 const throwRef=useRef(throwAt)
 useEffect(()=>{throwRef.current=throwAt})
 useEffect(()=>{
  const happy=new Image();happy.src='/garden/kono/happy.webp';const cheerImg=new Image();cheerImg.src='/garden/kono/excited.webp';kono.current={happy,cheer:cheerImg}
  flakes.current=Array.from({length:60},(_,i)=>({x:(i*97%100)/100,y:(i*61%100)/100,s:0.5+(i%5)/5}))
  // 1–3 are the far forts, 4–6 the near ones (left to right), for playing with a keyboard.
  const key=(e:KeyboardEvent)=>{const n=Number(e.key);if(n>=1&&n<=6&&!e.metaKey&&!e.ctrlKey){e.preventDefault();const r=round.current,f=r.forts[n-1],up=r.targets.find(x=>x.fort===n-1);const c=up?targetAt(r,up):{x:f.x,y:f.y-0.08*f.scale};throwRef.current(c.x,c.y)}}
  window.addEventListener('keydown',key)
  // The falling snow is only decoration: it stays still when motion is turned down (the app's setting, or the device's).
  const motion=document.documentElement.dataset.motion,calm=motion==='reduced'||(motion!=='full'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  let raf=0,last=performance.now(),acc=0
  const loop=(now:number)=>{
   acc+=Math.min(100,now-last)/(1000/60);last=now
   const n=Math.floor(acc);acc-=n
   if(n>0&&!ended.current){
    const after=step(round.current,n);round.current=after
    // What landed this frame: a cheer, a buzz, or a sorry for the penguin.
    for(const s of after.splats)if(s.t<=n){
     if(s.good){fx(s.text.includes('✨')?'fanfare':'squish',soundRef.current,Math.min(8,after.streak));cheer.current=1;try{vibrate(12)}catch{/* no vibration */}}
     else if(s.text)fx('nope',soundRef.current);else fx('thud',soundRef.current)}
    if(after.over){setOver(true);gameSound(after.score>0?'win':'lose',soundRef.current);window.setTimeout(done,900)}
    setHud(h=>h.score===after.score&&h.left===secondsLeft(after)&&h.streak===after.streak?h:{score:after.score,left:secondsLeft(after),streak:after.streak})
   }
   cheer.current=Math.max(0,cheer.current-0.04*n)
   if(!calm)for(const f of flakes.current){f.y+=0.0012*f.s*Math.max(1,n);f.x+=Math.sin(now/900+f.s*7)*0.0006;if(f.y>1)f.y=0}
   draw(canvas.current,round.current,kono.current,cheer.current,flakes.current)
   raf=requestAnimationFrame(loop)
  }
  raf=requestAnimationFrame(loop)
  return ()=>{cancelAnimationFrame(raf);window.removeEventListener('keydown',key)}
 },[])
 const down=(e:React.PointerEvent<HTMLDivElement>)=>{e.preventDefault();const box=e.currentTarget.getBoundingClientRect();throwAt((e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height)}
 return <div className="break-game snowball-fight">
  <div className="blast-top"><span className="blast-best">{best!==null?'Best '+best:'Snowball Fight'}</span><span className="blast-coins">{hud.streak>=3&&!over?'🔥 '+hud.streak+' in a row':''}</span></div>
  <div className={'snowball-frame'+(over?' is-over':'')} onPointerDown={down} role="img" aria-label={'Snowball Fight: '+hud.score+' point'+(hud.score===1?'':'s')+', '+hud.left+' seconds left'}>
   <canvas ref={canvas} width={W*2} height={H*2} aria-hidden="true"/>
   <strong className="snowball-score" aria-live="polite">{hud.score}</strong>
   <span className={'snowball-time'+(hud.left<=10?' is-low':'')} aria-hidden="true">⏱ {hud.left}</span>
   {!thrown&&!over&&<p className="stack-hint"><b>Tap a snowman</b><span>Golden ones are worth 5. Don’t hit the penguins!</span></p>}
  </div>
  <p className="blast-help">Tap or click a snowman to throw a snowball (or press 1–6: 1–3 are the far forts, 4–6 the near ones). Five hits in a row and each one is worth two.</p>
 </div>
}

// ---- Drawing ----
function draw(c:HTMLCanvasElement|null,r:Round,kono:{happy:HTMLImageElement;cheer:HTMLImageElement}|null,cheer:number,flakes:{x:number;y:number;s:number}[]){
 const g=c?.getContext('2d');if(!c||!g)return
 const w=c.width,h=c.height,X=(v:number)=>v*w,Y=(v:number)=>v*h
 // An evening sky going from deep blue to a soft pink at the horizon, with a big moon.
 const sky=g.createLinearGradient(0,0,0,h*0.5);sky.addColorStop(0,'#2b3570');sky.addColorStop(1,'#d9a3c4');g.fillStyle=sky;g.fillRect(0,0,w,h)
 {const mx=w*0.8,my=h*0.1,glow=g.createRadialGradient(mx,my,10,mx,my,140);glow.addColorStop(0,'rgba(255,250,230,.7)');glow.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=glow;g.fillRect(mx-140,my-140,280,280);g.fillStyle='#fffbe8';g.beginPath();g.arc(mx,my,34,0,Math.PI*2);g.fill()}
 // Pine trees on far hills.
 g.fillStyle='#c9d6f0';g.beginPath();g.moveTo(0,h*0.36);for(let x=0;x<=w;x+=40)g.lineTo(x,h*0.33+Math.sin(x*0.01)*18);g.lineTo(w,h);g.lineTo(0,h);g.fill()
 for(let i=0;i<9;i++){const tx=(i*113+30)%w,ty=h*0.34+Math.sin(tx*0.01)*18;g.fillStyle='#2f6b5a';g.beginPath();g.moveTo(tx,ty-60);g.lineTo(tx-22,ty);g.lineTo(tx+22,ty);g.fill();g.fillStyle='#fff';g.beginPath();g.moveTo(tx,ty-60);g.lineTo(tx-8,ty-38);g.lineTo(tx+8,ty-38);g.fill()}
 // The snowy field.
 const snow=g.createLinearGradient(0,h*0.36,0,h);snow.addColorStop(0,'#eef3ff');snow.addColorStop(1,'#d6e2f7');g.fillStyle=snow;g.beginPath();g.moveTo(0,h*0.4);for(let x=0;x<=w;x+=30)g.lineTo(x,h*0.39+Math.sin(x*0.008+1)*10);g.lineTo(w,h);g.lineTo(0,h);g.fill()
 // Targets behind their forts (far row first so near forts overlap).
 const order=r.forts.map((f,i)=>({f,i})).sort((a,b)=>a.f.y-b.f.y)
 for(const {f,i} of order){
  const x=r.targets.find(t=>t.fort===i)
  if(x)target(g,r,x,X,Y,w)
  fort(g,X(f.x),Y(f.y),f.scale*w*0.13)
 }
 // Snowballs in the air (with a shadow on the snow).
 for(const b of r.balls){const p=ballAt(b),k=b.t/20,sx=X(FROM.x+(b.x-FROM.x)*k),sy=Y(FROM.y+(b.y-FROM.y)*k)
  g.fillStyle='rgba(60,80,130,.18)';g.beginPath();g.ellipse(sx,sy,14*p.size,5*p.size,0,0,Math.PI*2);g.fill()
  g.fillStyle='#fff';g.strokeStyle='#a9bbdc';g.lineWidth=3;g.beginPath();g.arc(X(p.x),Y(p.y),16*p.size,0,Math.PI*2);g.fill();g.stroke()}
 // Splats and their points.
 for(const s of r.splats){const k=s.t/45;g.globalAlpha=1-k
  g.fillStyle='#fff';for(let j=0;j<7;j++){const a=j*0.9,d=(10+k*30);g.beginPath();g.arc(X(s.x)+Math.cos(a)*d,Y(s.y)+Math.sin(a)*d,7*(1-k)+2,0,Math.PI*2);g.fill()}
  if(s.text){g.font='800 '+Math.round(w*0.05)+'px system-ui, sans-serif';g.textAlign='center';g.lineWidth=8;g.strokeStyle=s.good?'#2b3570':'#7a1f33';g.strokeText(s.text,X(s.x),Y(s.y)-k*60-40);g.fillStyle=s.good?'#ffe48a':'#ffd0d8';g.fillText(s.text,X(s.x),Y(s.y)-k*60-40)}
  g.globalAlpha=1}
 // KONO at the bottom, hopping when a throw hits.
 const img=cheer>0.2?kono?.cheer:kono?.happy
 if(img?.complete&&img.naturalWidth){const kw=w*0.22,kh=kw*img.naturalHeight/img.naturalWidth,lift=Math.sin(cheer*Math.PI)*30;g.drawImage(img,X(FROM.x)-kw/2,h-kh+10-lift,kw,kh)}
 // Falling snow on top of everything.
 g.fillStyle='rgba(255,255,255,.85)';for(const f of flakes){g.beginPath();g.arc(X(f.x),Y(f.y),2+f.s*3,0,Math.PI*2);g.fill()}
}
/** A snow fort: a lumpy wall of snow blocks. */
function fort(g:CanvasRenderingContext2D,x:number,y:number,s:number){
 g.fillStyle='rgba(60,80,130,.16)';g.beginPath();g.ellipse(x,y+s*0.42,s*1.15,s*0.18,0,0,Math.PI*2);g.fill()
 const grad=g.createLinearGradient(0,y-s*0.3,0,y+s*0.45);grad.addColorStop(0,'#ffffff');grad.addColorStop(1,'#c7d5ef');g.fillStyle=grad
 g.beginPath();g.moveTo(x-s,y+s*0.42);g.lineTo(x-s,y-s*0.05);for(let k=0;k<=4;k++){const bx=x-s+k*s*0.5;g.quadraticCurveTo(bx+s*0.12,y-s*0.32,bx+s*0.25,y-s*0.1)}g.lineTo(x+s,y+s*0.42);g.closePath();g.fill()
 g.strokeStyle='#a9bbdc';g.lineWidth=3;g.stroke()
 g.strokeStyle='rgba(169,187,220,.6)';g.lineWidth=2;for(const [a,b] of [[-0.5,0.12],[0.1,0.12],[0.6,0.12],[-0.2,0.3],[0.35,0.3]]){g.beginPath();g.moveTo(x+a*s,y+b*s);g.lineTo(x+(a+0.3)*s,y+b*s);g.stroke()}
}
/** A snowman, a golden snowman or a penguin, popping up from behind its fort. */
function target(g:CanvasRenderingContext2D,r:Round,t:Target,X:(v:number)=>number,Y:(v:number)=>number,w:number){
 const f=r.forts[t.fort],c=targetAt(r,t),rad=c.r*w,cx=X(c.x),cy=Y(c.y),up=upness(t)
 g.save();g.beginPath();g.rect(cx-rad*3,0,rad*6,Y(f.y)-f.scale*w*0.13*0.05);g.clip()
 if(t.hit){g.translate(cx,cy);g.rotate(t.hit*0.05*(t.fort%2?1:-1));g.translate(-cx,-cy)}
 if(t.kind==='penguin'){
  g.fillStyle='#24263a';g.beginPath();g.ellipse(cx,cy+rad*0.7,rad*0.95,rad*1.3,0,0,Math.PI*2);g.fill()
  g.fillStyle='#fff';g.beginPath();g.ellipse(cx,cy+rad*0.85,rad*0.62,rad*1.05,0,0,Math.PI*2);g.fill()
  g.fillStyle='#24263a';for(const s of [-1,1]){g.beginPath();g.arc(cx+s*rad*0.28,cy+rad*0.05,rad*0.12,0,Math.PI*2);g.fill()}
  g.fillStyle='#f2a33a';g.beginPath();g.moveTo(cx-rad*0.18,cy+rad*0.28);g.lineTo(cx+rad*0.18,cy+rad*0.28);g.lineTo(cx,cy+rad*0.55);g.fill()
  g.fillStyle='#e2506a';g.fillRect(cx-rad*0.8,cy+rad*0.62,rad*1.6,rad*0.22)
 }else{
  const gold=t.kind==='gold',body=gold?'#ffd75e':'#ffffff',edge=gold?'#d39a1c':'#a9bbdc'
  if(gold){const glow=g.createRadialGradient(cx,cy,rad*0.4,cx,cy,rad*2.4);glow.addColorStop(0,'rgba(255,230,120,.7)');glow.addColorStop(1,'rgba(255,230,120,0)');g.fillStyle=glow;g.fillRect(cx-rad*2.4,cy-rad*2.4,rad*4.8,rad*4.8)}
  g.fillStyle=body;g.strokeStyle=edge;g.lineWidth=3
  g.beginPath();g.arc(cx,cy+rad*1.45,rad*1.15,0,Math.PI*2);g.fill();g.stroke()
  g.beginPath();g.arc(cx,cy,rad,0,Math.PI*2);g.fill();g.stroke()
  g.fillStyle='#2b2b3a';for(const s of [-1,1]){g.beginPath();g.arc(cx+s*rad*0.32,cy-rad*0.15,rad*0.11,0,Math.PI*2);g.fill()}
  g.fillStyle='#f08a2c';g.beginPath();g.moveTo(cx,cy+rad*0.02);g.lineTo(cx+rad*0.62,cy+rad*0.14);g.lineTo(cx,cy+rad*0.26);g.fill()
  // A hat: a top hat, or a crown on the golden one.
  if(gold){g.fillStyle='#fff3b0';g.strokeStyle='#d39a1c';g.beginPath();g.moveTo(cx-rad*0.6,cy-rad*0.75);g.lineTo(cx-rad*0.6,cy-rad*1.25);g.lineTo(cx-rad*0.3,cy-rad*1);g.lineTo(cx,cy-rad*1.35);g.lineTo(cx+rad*0.3,cy-rad*1);g.lineTo(cx+rad*0.6,cy-rad*1.25);g.lineTo(cx+rad*0.6,cy-rad*0.75);g.closePath();g.fill();g.stroke()}
  else{g.fillStyle='#2b2b3a';g.fillRect(cx-rad*0.75,cy-rad*0.95,rad*1.5,rad*0.16);g.fillRect(cx-rad*0.48,cy-rad*1.55,rad*0.96,rad*0.64);g.fillStyle='#c0394b';g.fillRect(cx-rad*0.48,cy-rad*1.08,rad*0.96,rad*0.14)}
  g.fillStyle='#c0394b';g.fillRect(cx-rad*0.8,cy+rad*0.72,rad*1.6,rad*0.2)
 }
 g.restore()
 if(up>0.9&&!t.hit&&t.kind==='gold'){g.fillStyle='#fff';g.font=Math.round(rad*0.6)+'px system-ui';g.textAlign='center';g.fillText('✦',cx+rad*1.1,cy-rad*0.9)}
}
