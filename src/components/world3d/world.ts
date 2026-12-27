import * as THREE from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {friendFigure,type Kit} from './friends'
import {outfitFigure} from './outfits'
import {batch,type Pooled} from './batch'
import {around,blade,ground,skyPainting,surface,tone,type Paint,type Season} from './paint'

/** KONO's island as a storybook scene in 3D (World3D). Everything is modelled in code and painted by paint.ts in
 * the colours of the island on the KONO page: mottled grass spilling over stone cliffs, worn paths, a thatched
 * cottage, leafy trees, a pond, and KONO and its friends as small furry figures in brown ink. The world curves
 * away from the middle of the view like a rolled-up map. Light, sky and glowing windows follow the time of day;
 * in winter the island is snowy and it snows. Original shapes and colours; nothing here is stored. */

export type Phase='morning'|'afternoon'|'evening'|'night'
export type WorldFriend={id:string;name:string}
/** A favor under way (store/islandFriends): things to pick up, things to catch, or hide-and-seek */
export type WorldFavor={friend:string;kind:'gather'|'catch'|'seek';thing:string;n:number}
export type Moment='pick'|'shake'|'cast'|'bite'|'catch'|'miss'|'gift'
export type WorldOptions={
 canvas:HTMLCanvasElement;phase:Phase;season:Season;still:boolean;friends:WorldFriend[]
 /** KONO's fur, matching the colour it wears (the paint shop) */
 fur:number
 /** What KONO is wearing (store/konoWardrobe), or null */
 outfit:string|null
 /** What the button would do here (null: nothing), and whether it can be pressed yet */
 onNear:(label:string|null,ready:boolean)=>void
 /** A line to show; `who` is empty for what KONO does */
 onSay:(who:string,line:string)=>void
 /** A friend was spoken to: what they say (and any favor) is up to the page */
 onTalk:(id:string)=>void
 /** How many of the favor's things are found so far */
 onGot:(n:number)=>void
 /** What's in KONO's pocket (just for this visit; nothing is stored) */
 onPocket:(pocket:Record<string,number>)=>void
 /** KONO stepped into the sailboat */
 onSail:()=>void
 /** KONO went in at the cottage door */
 onHome:()=>void
 /** The first picture is on the screen */
 onReady:()=>void
 /** Something happened worth a sound */
 onMoment:(what:Moment)=>void
}
type Vec={x:number;z:number}
type Obstacle={x:number;z:number;r:number}
type Tree={x:number;z:number;r:number;o:THREE.Group;fruit:THREE.Group[];kind:string;shake:number}
type Pickup={o:THREE.Object3D;x:number;z:number;kind:string;y:number;floor:number;vy:number;gone:number;favor?:boolean;drift?:number}
type Puff={o:THREE.Mesh;life:number}
type Walker={id:string;name:string;at:Vec;to:Vec;rest:number;body:THREE.Group;tag:THREE.Mesh;talkUntil:number;step:number;mark:THREE.Mesh;joy:number;hiding:boolean;gifted:boolean;guest?:boolean;side:number;trip:number;eyes:Blinker|null;plan?:'pond';pastime?:{kind:'nap'|'pond';from:number;until:number;edge:Vec;next:number}|null}
type Blinker={eyes:THREE.Object3D[];next:number;asleep?:boolean}
type Thing={kind:'item';item:Pickup}|{kind:'tree';tree:Tree}|{kind:'found';w:Walker}|{kind:'gift';w:Walker;fruit:string}|{kind:'talk';w:Walker}|{kind:'cast'}|{kind:'sail'}|{kind:'home'}|{kind:'rest'}|{kind:'reel'}
/** How each friend gets about (pace, how high it bounces, how quickly it steps, how far it rocks) and what it does
 * when it has time to itself: a nap where it stands, or a while on the pond */
const HABIT:Record<string,{pace:number;hop:number;beat:number;rock:number;likes:'nap'|'pond'}>={
 cat:{pace:1.2,hop:.05,beat:10,rock:.05,likes:'nap'},fox:{pace:1.55,hop:.07,beat:12,rock:.05,likes:'nap'},duck:{pace:.95,hop:.04,beat:11,rock:.16,likes:'pond'},
 frog:{pace:1.35,hop:.42,beat:5,rock:0,likes:'pond'},bunny:{pace:1.6,hop:.3,beat:6.5,rock:0,likes:'nap'},turtle:{pace:.5,hop:.02,beat:5,rock:.05,likes:'pond'},
 hedgehog:{pace:.9,hop:.03,beat:13,rock:.08,likes:'nap'},owl:{pace:1,hop:.16,beat:8,rock:.06,likes:'nap'},
}
/** Where a tap sent KONO, and what to do on arriving */
type Goal={at:Vec;want:object|string|null;reach:number;left:number;side:number}
type Line={at:number;bite:number;state:'wait'|'bite'}

const R=11,BEACH=1.7,CURVE=0.0058
const islandR=(a:number,r=R)=>r*(1+.06*Math.sin(3*a+.6)+.04*Math.sin(5*a+2.1)+.02*Math.sin(9*a+.3))
const ring=(r:number,n=96)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,rr=islandR(a,r);return {x:Math.cos(a)*rr,z:Math.sin(a)*rr}})
const PLATEAU_C={x:-0.5,z:-6.4}
const PLATEAU=Array.from({length:64},(_,i)=>{const a=i/64*Math.PI*2,r=4.3*(1+.07*Math.sin(2*a+1)+.04*Math.sin(4*a+.4));return {x:PLATEAU_C.x+Math.cos(a)*r*1.4,z:PLATEAU_C.z+Math.sin(a)*r*.6}})
const PLATEAU_TOP=1.3
const inside=(p:Vec,poly:Vec[])=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)hit=!hit}return hit}
const SHORE=ring(R+BEACH-.35),SAND=-.42
/** The jetty: out from the front shore along this angle */
const JETTY={a:1.2,from:R-1.4,to:R+4.1,half:.6},jx=Math.cos(JETTY.a),jz=Math.sin(JETTY.a),jr=islandR(JETTY.a,1)
const alongJetty=(p:Vec)=>p.x*jx+p.z*jz,onJetty=(p:Vec)=>{const d=alongJetty(p);return Math.abs(p.x*jz-p.z*jx)<JETTY.half&&d>JETTY.from*jr&&d<R*jr+3.55}
const aboutTerrace=(kx:number,kz:number)=>PLATEAU.map(p=>({x:PLATEAU_C.x+(p.x-PLATEAU_C.x)*kx,z:PLATEAU_C.z+(p.z-PLATEAU_C.z)*kz}))
/** Where KONO can stand up on the terrace, the bank it can't walk through, and the steps that join the two */
const TERRACE=aboutTerrace(.9,.88),BANK=aboutTerrace(1.12,1.3),STEPS={x:-.4,half:.8,low:-1.9,high:-3.6}
const onSteps=(p:Vec)=>Math.abs(p.x-STEPS.x)<STEPS.half-.12&&p.z<STEPS.low&&p.z>STEPS.high-.9
const heightAt=(p:Vec)=>onSteps(p)?PLATEAU_TOP*Math.min(1,(STEPS.low-p.z)/(STEPS.low-STEPS.high)):inside(p,TERRACE)?PLATEAU_TOP:onJetty(p)?0:SAND*Math.min(1,Math.max(0,(Math.hypot(p.x,p.z)/islandR(Math.atan2(p.z,p.x),1)-R-.05)/.6))
const DOOR={x:4.75,z:-2.18}
const REST={x:-5.75,z:3.35}
const POND={x:4.3,z:4.8,rx:1.75,rz:1.25}
const PATHS=[[[-.2,9.6],[-.5,6.4],[.1,3.6],[-.4,.6],[-.4,-2.2]],[[-.3,-.1],[2.4,.3],[5.1,-1.7]],[[-.3,6.6],[1.6,7.7],[3.9,10.1]],[[0,2.9],[-2.2,2.3],[-4.3,2.9]]] as const

const SKY:Record<Phase,{top:string;low:string;sun:number;sunI:number;hemi:number;fog:string;glow:number}>={
 morning:{top:'#9fd0ff',low:'#fff0dc',sun:0xfff1dc,sunI:2.4,hemi:1.5,fog:'#f9e8d8',glow:0},
 afternoon:{top:'#7cc2ff',low:'#e2f3ff',sun:0xfffaf0,sunI:2.7,hemi:1.6,fog:'#dcefff',glow:0},
 evening:{top:'#6a6fc4',low:'#ffc59a',sun:0xffb27a,sunI:1.9,hemi:1.1,fog:'#f0b99c',glow:.7},
 night:{top:'#141c4a',low:'#3a4690',sun:0xb8c8ff,sunI:1.05,hemi:.95,fog:'#28336f',glow:1},
}

/** Bends a material's vertices down with distance from the point the camera looks at. */
const bendUniform={value:new THREE.Vector3(0,0,CURVE)}
function bend<M extends THREE.Material>(m:M):M{
 m.onBeforeCompile=s=>{
  s.uniforms.uBend=bendUniform
  s.vertexShader='uniform vec3 uBend;\n'+s.vertexShader.replace('#include <project_vertex>',`
   vec4 mvPosition=vec4(transformed,1.0);
   #ifdef USE_INSTANCING
   mvPosition=instanceMatrix*mvPosition;
   #endif
   vec4 wp=modelMatrix*mvPosition;
   float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;
   wp.y-=(dz*dz+dx*dx)*uBend.z;
   mvPosition=viewMatrix*wp;
   gl_Position=projectionMatrix*mvPosition;`)
 }
 m.customProgramCacheKey=()=>'bent'
 return m
}
/** Toon light in three soft steps, so shapes read as painted rather than rendered. */
const TOON=(()=>{const t=new THREE.DataTexture(new Uint8Array([150,150,150,255,210,210,210,255,255,255,255,255]),3,1);t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t})()
/** An ink line: the back faces pushed out a little, heavier here and lighter there like a pen.
 * `behind` sets the line back in depth, so a furry shape is inked round its edge and not round every tuft. */
function ink(color:number,w:number,behind:number,pooled=false){
 // Brown ink, leaning a little towards what it outlines
 const c=new THREE.Color(color).multiplyScalar(.32).lerp(new THREE.Color(0x7a4130),.62)
 const m=new THREE.MeshBasicMaterial({color:pooled?0xffffff:c,vertexColors:pooled,side:THREE.BackSide})
 m.userData={pen:c,w,behind}
 m.onBeforeCompile=s=>{
  s.uniforms.uBend=bendUniform
  s.vertexShader='uniform vec3 uBend;\n'+(pooled?'attribute float pen;\n':'')+s.vertexShader.replace('#include <project_vertex>',`
   vec4 wp=modelMatrix*vec4(transformed,1.0);
   wp.xyz+=normalize(mat3(modelMatrix)*normal)*${pooled?'pen':w.toFixed(3)}*(.85+.5*sin(position.x*7.+position.y*5.)*sin(position.z*6.+position.y*9.));
   float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;
   wp.y-=(dz*dz+dx*dx)*uBend.z;
   vec4 mvPosition=viewMatrix*wp;mvPosition.xyz*=1.+${behind.toFixed(3)}/length(mvPosition.xyz);
   gl_Position=projectionMatrix*mvPosition;`)
 }
 m.customProgramCacheKey=()=>'ink'+(pooled?'*':w)+':'+behind
 return m
}

const GIFT=['$? For me? This is the nicest part of my day.','$! I’ll save you the best bite. Well, the second best.','$! You remembered they’re my favorite.']
const FISH=['a sunny little minnow','a very round pufferfish','a sleepy flounder','a stripy fish with a big smile','a tiny seahorse','a shy silver sardine']

export class World{
 private renderer:THREE.WebGLRenderer
 private sun!:THREE.DirectionalLight
 private scene=new THREE.Scene()
 private camera=new THREE.PerspectiveCamera(32,1,.1,220)
 private raf=0
 private last=0
 private kono!:{group:THREE.Group;body:THREE.Group;paws:THREE.Object3D[];feet:THREE.Object3D[];at:Vec;yaw:number;step:number;y:number}
 private focus=new THREE.Vector3()
 private steer={x:0,y:0}
 private walkers:Walker[]=[]
 private obstacles:Obstacle[]=[]
 private water!:THREE.ShaderMaterial
 private snow:THREE.Points|null=null
 private koi:{o:THREE.Object3D;p:number}[]=[]
 private nearLabel:string|null=null
 private thing:Thing|null=null
 private favor:WorldFavor|null=null
 private got=0
 private arrow!:THREE.Mesh
 private line:Line|null=null
 private rod=new THREE.Group()
 private bob=new THREE.Group()
 private joy=0
 private goal:Goal|null=null
 private flag!:THREE.Mesh
 private shown=false
 private resting=false
 private cup!:THREE.Object3D
 private boat=new THREE.Group()
 private gulls:{o:THREE.Object3D;p:number}[]=[]
 private flames:THREE.Object3D[]=[]
 private idle=0
 private zoom=1
 private intro=1
 private pace={n:0,sum:0,level:0,frame:0}
 private trees:Tree[]=[]
 private items:Pickup[]=[]
 private pocket:Record<string,number>={}
 private puffs:Puff[]=[]
 private puffAt=0
 private hearts:{o:THREE.Mesh;life:number}[]=[]
 private heartTex:THREE.CanvasTexture|null=null
 private zTex:THREE.CanvasTexture|null=null
 private o:WorldOptions
 private ro:ResizeObserver
 private stopped=false
 /** Something is open over the island: hold the picture still */
 paused=false
 private mats=new Map<string,THREE.Material>()
 /** Outline weight for what's being built: thinner on the little figures */
 private inkW=.04
 private blinkers:Blinker[]=[]
 private sway:{o:THREE.Object3D;p:number;faded?:boolean}[]=[]
 private sky!:THREE.CanvasTexture
 private smoke:THREE.Mesh[]=[]
 private flutter:{o:THREE.Group;wings:THREE.Object3D[];c:Vec;r:number;p:number;y:number}[]=[]
 private fireflies:THREE.Points|null=null

 constructor(o:WorldOptions){
  this.o=o
  this.renderer=new THREE.WebGLRenderer({canvas:o.canvas,antialias:true,powerPreference:'high-performance'})
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75))
  this.renderer.outputColorSpace=THREE.SRGBColorSpace
  this.renderer.toneMapping=THREE.NeutralToneMapping
  this.renderer.toneMappingExposure=1
  this.renderer.shadowMap.enabled=true
  this.renderer.shadowMap.type=THREE.PCFShadowMap
  this.build()
  this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(o.canvas.parentElement??o.canvas)
  this.resize()
  this.raf=requestAnimationFrame(this.tick)
 }

 setSteer(x:number,y:number){this.steer={x,y};if(x||y)this.goal=null}
 /** A tap on the picture (0 to 1 across and down): KONO walks there, or up to what was tapped and does what the
  * button would. */
 tap(u:number,v:number){
  const el=this.renderer.domElement,w=el.clientWidth,h=el.clientHeight
  // What's under the finger: compare with where each thing is drawn, curve of the world included
  const on=(x:number,y:number,z:number)=>{const f=this.focus,dz=z-f.z,dx=(x-f.x)*.35,p=new THREE.Vector3(x,y-(dz*dz+dx*dx)*CURVE,z).project(this.camera);return Math.hypot((p.x+1)/2*w-u*w,(1-p.y)/2*h-v*h)}
  let best:{d:number;at:Vec;want:object|string;reach:number}|null=null
  const offer=(d:number,at:Vec,want:object|string,reach:number)=>{if(d<52&&(!best||d<best.d))best={d,at,want,reach}}
  for(const f of this.walkers)if(!f.hiding)offer(on(f.at.x,heightAt(f.at)+.7,f.at.z)*.85,f.at,f,1)
  for(const i of this.items)if(!i.gone)offer(on(i.x,i.y+.1,i.z),i,i,.5)
  for(const t of this.trees)if(t.fruit.length)offer(on(t.x,t.o.position.y+1.4,t.z)*.8,t,t,t.r+.5)
  offer(on(DOOR.x,.6,DOOR.z),{x:DOOR.x-.35,z:DOOR.z+.7},'home',.3);offer(on(REST.x,.1,REST.z)*.8,{x:REST.x+1.2,z:REST.z},'rest',.4)
  offer(on(this.boat.position.x,.6,this.boat.position.z)*.8,{x:jx*(R*jr+1.6),z:jz*(R*jr+1.6)},'sail',.3)
  const hit=best as {at:Vec;want:object|string;reach:number}|null
  let at=hit?.at??null
  if(!at){
   // Follow the line of sight until it meets the curved ground
   const o=this.camera.position.clone(),dir=new THREE.Vector3(u*2-1,1-v*2,.5).unproject(this.camera).sub(o).normalize(),p=o.clone()
   for(let i=0;i<700&&!at;i++){p.addScaledVector(dir,.08);const dz=p.z-this.focus.z,dx=(p.x-this.focus.x)*.35,q={x:p.x,z:p.z};if(p.y<=heightAt(q)-(dz*dz+dx*dx)*CURVE)at=q}
   if(!at||Math.hypot(at.x,at.z)>R+6)return
  }
  this.goal={at,want:hit?.want??null,reach:hit?.reach??.15,left:12,side:Math.random()<.5?-1:1}
  if(this.line||this.resting)this.idle=0
  if(!hit){this.flag.position.set(at.x,heightAt(at)+.06,at.z);this.flag.userData.at=performance.now()}
 }
 /** The favor KONO is helping with: its things appear on the island (or the friend runs off to hide). */
 setFavor(f:WorldFavor|null){
  if(f?.friend===this.favor?.friend&&f?.kind===this.favor?.kind)return
  this.favor=f;this.got=0
  for(const it of this.items)if(it.favor){it.o.visible=false;it.gone=1}
  for(const w of this.walkers)if(w.hiding){w.hiding=false;w.to={...w.at}}
  if(!f)return
  if(f.kind==='seek'){const w=this.walkers.find(x=>x.id===f.friend);if(w)this.hide(w);return}
  const spots:Vec[]=[]
  for(let i=0;i<900&&spots.length<f.n;i++){const a=Math.random()*Math.PI*2,r=2+Math.random()*(R-2.6),p={x:Math.cos(a)*r,z:Math.sin(a)*r},far=i<500?3:1.4
   if(this.open(p,.45)&&!onSteps(p)&&!onJetty(p)&&Math.hypot(p.x-this.kono.at.x,p.z-this.kono.at.z)>2&&spots.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>far))spots.push(p)}
  for(const p of spots){const o=this.trinket(f.thing),floor=heightAt(p)+(f.kind==='catch'?.95:.03);o.position.set(p.x,floor,p.z);this.scene.add(o)
   this.items.push({o,x:p.x,z:p.z,kind:f.thing,y:floor,floor,vy:0,gone:0,favor:true,drift:f.kind==='catch'?Math.random()*6+.1:0})}
 }
 /** Which friends would like a hand: they get a "!" over their name. */
 setAsks(ids:string[]){for(const w of this.walkers)w.mark.visible=ids.includes(w.id)}
 /** A friend has heard their thank-you. */
 cheer(id:string){const w=this.walkers.find(x=>x.id===id);if(!w)return;const now=performance.now();w.joy=now;this.joy=now;for(let i=0;i<3;i++)this.heart(w.at.x+(i-1)*.4,w.at.z,i*.18)}
 /** The picture on screen right now, big enough to keep, without the game's markers. */
 photo(){
  const was=this.renderer.getPixelRatio();this.renderer.setPixelRatio(Math.max(2,was));this.resize();const marks=[this.arrow,this.flag,...this.walkers.map(w=>w.mark)],seen=marks.map(m=>m.visible);for(const m of marks)m.visible=false
  // KONO looks at the camera, eyes open
  const k=this.kono.group.rotation,yaw=k.y;k.y=this.resting?yaw:0;for(const e of this.blinkers[0].eyes)e.scale.y=e.userData.sy as number
  this.sun.shadow.needsUpdate=true;this.renderer.render(this.scene,this.camera);k.y=yaw;const el=this.renderer.domElement,c=document.createElement('canvas');c.width=el.width;c.height=el.height;c.getContext('2d')!.drawImage(el,0,0)
  marks.forEach((m,i)=>{m.visible=seen[i]});this.renderer.setPixelRatio(was);this.resize();return c
 }
 /** Closer or further away; 1 is the usual view. */
 zoomBy(f:number){this.zoom=Math.min(1.3,Math.max(.55,this.zoom*f))}
 /** Whatever a friend was up to by itself, it stops: awake, and back on dry land. */
 private rouse(w:Walker){
  if(w.pastime?.kind==='pond'){w.at={...w.pastime.edge};w.to={...w.at}}
  w.pastime=null;w.plan=undefined;if(w.eyes)w.eyes.asleep=false
 }
 private hide(w:Walker){
  this.rouse(w)
  const behind=this.obstacles.filter(o=>o.r>=.45&&o.r<=.85).map(o=>({x:o.x,z:o.z-o.r-.4})).filter(p=>this.open(p)&&Math.hypot(p.x-w.at.x,p.z-w.at.z)>3&&Math.hypot(p.x-this.kono.at.x,p.z-this.kono.at.z)>3)
  const p=behind[Math.floor(Math.random()*behind.length)]??{x:-w.at.x*.8,z:-w.at.z*.8}
  w.hiding=true;w.at={...p};w.to={...p};w.step=0;w.talkUntil=0;w.body.rotation.y=0
 }
 private found(n:number){this.got+=n;const f=this.favor,done=!!f&&this.got>=f.n,got=this.got;if(done){this.favor=null}this.o.onGot(got)}
 act(){
  const th=this.thing,now=performance.now(),k=this.kono;if(!th)return
  if(th.kind==='tree'){const t=th.tree;t.shake=now
   // The fruit tumbles down round the foot of the tree, ready to pick up
   t.fruit.forEach((f,i)=>{const a=Math.atan2(k.at.x-t.x,k.at.z-t.z)+(i-1)*.9,d=t.r+.55;let x=t.x+Math.sin(a)*d,z=t.z+Math.cos(a)*d
    if(!this.open({x,z})){x=k.at.x+(i-1)*.45;z=k.at.z+.35}
    const wp=new THREE.Vector3();f.getWorldPosition(wp);t.o.remove(f);f.traverse(c=>{const m=c as THREE.Mesh;if(m.userData.solid){m.material=m.userData.solid as THREE.Material;delete m.userData.solid}else if(m.isMesh)m.visible=true});f.position.set(x,wp.y,z);this.scene.add(f)
    this.items.push({o:f,x,z,kind:t.kind,y:wp.y,floor:heightAt({x,z})+.02,vy:0,gone:0})})
   t.fruit=[];this.o.onMoment('shake');this.o.onSay('','KONO shook the tree. '+(t.kind==='peach'?'Peaches':'Apples')+' fell down!')
  }else if(th.kind==='item'){const it=th.item;it.gone=now;this.joy=now;this.o.onMoment('pick')
   if(it.favor)this.found(1)
   else{this.pocket[it.kind]=(this.pocket[it.kind]??0)+1;this.o.onPocket({...this.pocket});this.o.onSay('','KONO picked up '+(it.kind==='apple'?'an ':'a ')+it.kind+'!')}
  }else if(th.kind==='found'){const w=th.w;w.joy=now;this.heart(w.at.x,w.at.z);this.o.onMoment('pick');w.hiding=false
   this.found(1);if(this.favor)window.setTimeout(()=>{if(!this.stopped&&this.favor?.friend===w.id)this.hide(w)},1500)
  }else if(th.kind==='gift'){const w=th.w,f=th.fruit;this.pocket[f]--;if(!this.pocket[f])delete this.pocket[f];w.gifted=true;w.talkUntil=now+4000;this.face2(w)
   this.o.onPocket({...this.pocket});this.o.onMoment('gift');this.cheer(w.id);this.o.onSay(w.name,GIFT[Math.floor(Math.random()*GIFT.length)].replace('$',f==='apple'?'An apple':'A peach'))
  }else if(th.kind==='cast'){k.yaw=Math.atan2(jx,jz);this.line={at:now,bite:now+1600+Math.random()*2600,state:'wait'};this.o.onMoment('cast');this.o.onSay('','KONO cast a line. Wait for the float to dip…')
  }else if(th.kind==='home'){this.o.onMoment('gift');this.o.onHome()
  }else if(th.kind==='sail'){this.o.onSail()
  }else if(th.kind==='rest'){this.resting=true;const cold=this.o.season==='winter';k.at={x:REST.x+(cold?0:.05),z:REST.z+(cold?-1.1:.45)};k.yaw=cold?0:.12
   const seats=cold?[[-1.3,.1],[1.3,.1],[.95,-1.1]]:[[-1.45,.5],[1.55,.7],[.1,-1.35]];let any=false
   this.walkers.forEach((w,i)=>{if(w.hiding||!seats[i])return;any=true;this.rouse(w);w.guest=true;w.trip=16;w.talkUntil=0;w.rest=30;w.to={x:REST.x+seats[i][0],z:REST.z+seats[i][1]}})
   this.o.onMoment('gift');this.o.onSay('',(cold?'KONO warms up by the fire with a mug of cocoa.':'KONO pours the tea. Time for a picnic.')+(any?' Here come the others!':''))
  }else if(th.kind==='reel'){const l=this.line;this.line=null
   if(l?.state==='bite'){this.pocket.fish=(this.pocket.fish??0)+1;this.joy=now;this.o.onMoment('catch');this.o.onPocket({...this.pocket});this.o.onSay('','KONO met '+FISH[Math.floor(Math.random()*FISH.length)]+', said hello, and let it go!')}
   else{this.o.onMoment('miss');this.o.onSay('','Too soon! Wait until the float dips.')}
  }else{const w=th.w;if(w.pastime?.kind==='nap')this.rouse(w);w.talkUntil=now+5000;if(!w.pastime)w.to={...w.at};w.gifted=false;w.mark.userData.met=true;this.face2(w);this.heart(w.at.x,w.at.z);this.o.onTalk(w.id)}
  this.nearLabel=''
 }
 private face2(w:Walker){w.body.rotation.y=Math.atan2(this.kono.at.x-w.at.x,this.kono.at.z-w.at.z);this.kono.yaw=w.body.rotation.y+Math.PI}
 /** The little things a favor is about. */
 private trinket(kind:string,tint=0xffa44f){
  const g=new THREE.Group(),was=this.inkW;this.inkW=.02
  if(kind==='acorn'){const nut=this.mesh(new THREE.SphereGeometry(.13,14,10),0xc98a4c);nut.scale.y=1.2;nut.position.y=.15;g.add(nut);const cap=this.mesh(new THREE.SphereGeometry(.15,14,8,0,Math.PI*2,0,Math.PI/2),0x8a5a38,{paint:'wood'});cap.scale.y=.75;cap.position.y=.2;g.add(cap);const st=this.mesh(new THREE.CylinderGeometry(.015,.02,.08,6),0x8a5a38);st.position.y=.34;g.add(st);g.rotation.z=.35}
  else if(kind==='feather'){const f=new THREE.Group();this.clump([-1,1].flatMap(sx=>Array.from({length:6},(_,i)=>blade(new THREE.Vector3(0,.05+i*.055,0),new THREE.Vector3(sx*.8,.8,0),new THREE.Vector3(0,.5,1),.17-i*.008,.035))),0x8fb8dc,.014,f);const q=this.mesh(new THREE.CylinderGeometry(.012,.016,.46,6),0xfff4d8);q.position.y=.2;f.add(q);f.rotation.set(-.6,.3,.7);f.position.y=.06;g.add(f)}
  else if(kind==='pebble')for(const [x,z,r,c] of [[0,0,.13,0xa9a3b5],[.17,.07,.09,0xcdbfae],[-.13,.1,.08,0xd8d2cc]] as const){const p=this.mesh(new THREE.SphereGeometry(r,12,8),c,{paint:'plaster'});p.scale.y=.6;p.position.set(x,r*.55,z);g.add(p)}
  else if(kind==='shell')g.add(this.shell(0xffc6d0))
  else if(kind==='snowflake'){const f=new THREE.Group();for(let i=0;i<3;i++){const b=this.mesh(new THREE.CapsuleGeometry(.022,.4,3,6),0xffffff,{glow:.35});b.rotation.z=i*Math.PI/3;f.add(b)}for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/2,b=this.mesh(new THREE.OctahedronGeometry(.055,0),0xcfe6ff,{glow:.35});b.position.set(Math.cos(a)*.2,Math.sin(a)*.2,0);f.add(b)}g.add(f)}
  else{for(const side of [-1,1]){const pivot=new THREE.Group();for(const [x,z,r] of [[.13,.05,.13],[.09,-.1,.09]] as const){const w=this.mesh(new THREE.SphereGeometry(r,12,8),tint,{ink:.014});w.scale.y=.12;w.position.set(side*x,0,-z);pivot.add(w)}pivot.userData.wing=side;g.add(pivot)}const b=this.mesh(new THREE.CapsuleGeometry(.025,.17,3,6),0x6a3f33);b.rotation.x=Math.PI/2;g.add(b)}
  this.inkW=was;return g
 }
 private shell(col:number){
  const sh=new THREE.Group(),cap=this.mesh(new THREE.SphereGeometry(.18,14,8,0,Math.PI*2,0,Math.PI/2),col,{ink:.018});cap.scale.set(1,.5,.9);sh.add(cap)
  for(const a of [-.9,-.45,0,.45,.9]){const rib=this.mesh(new THREE.CapsuleGeometry(.012,.2,3,5),tone(col,.45).getHex(),{ink:false,shadow:false});rib.rotation.set(1.15,0,0);rib.position.set(Math.sin(a)*.09,.075-Math.abs(a)*.025,.06);rib.rotation.z=-a*.6;sh.add(rib)}
  return sh
 }
 /** A little heart floats up over a friend you talk to. */
 private snore(w:Walker){
  if(!this.zTex){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!;g.font='900 50px ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=11;g.strokeStyle='#fffaf0';g.strokeText('z',32,30);g.fillStyle='#6f83c4';g.fillText('z',32,30);this.zTex=new THREE.CanvasTexture(c);this.zTex.colorSpace=THREE.SRGBColorSpace}
  this.float(this.zTex,w.at.x+.25,heightAt(w.at)+1.1,w.at.z,.38)
 }
 private float(map:THREE.Texture,x:number,y:number,z:number,size:number,wait=0){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),bend(new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false})))
  m.position.set(x,y,z);m.renderOrder=3;this.scene.add(m);m.scale.setScalar(0);this.hearts.push({o:m,life:-wait})
 }
 private heart(x:number,z:number,wait=0){
  if(!this.heartTex){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!
   g.translate(32,34);g.beginPath();g.moveTo(0,18);g.bezierCurveTo(-30,-2,-18,-28,0,-12);g.bezierCurveTo(18,-28,30,-2,0,18);g.closePath()
   g.lineWidth=6;g.strokeStyle='#fff';g.stroke();g.fillStyle='#ff6f91';g.fill();g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.ellipse(-9,-8,4,6,-.6,0,7);g.fill()
   this.heartTex=new THREE.CanvasTexture(c);this.heartTex.colorSpace=THREE.SRGBColorSpace}
  this.float(this.heartTex,x,1.5+heightAt({x,z}),z,.5,wait)
 }
 dispose(){
  this.stopped=true;cancelAnimationFrame(this.raf);this.ro.disconnect()
  this.scene.traverse(obj=>{const m=obj as THREE.Mesh;m.geometry?.dispose?.();const mats=Array.isArray(m.material)?m.material:m.material?[m.material]:[];for(const mat of mats){for(const v of Object.values(mat))if(v instanceof THREE.Texture)v.dispose();mat.dispose()}})
  this.renderer.dispose()
 }

 /** One soft (smooth-shaded) material per colour, bent with the world. */
 private soft(color:number,opts:{flat?:boolean;glow?:number;paint?:Paint}={}){
  const key=color+':'+(opts.paint??'')+':'+(opts.glow??0)
  let m=this.mats.get(key) as THREE.MeshToonMaterial|undefined
  if(!m){m=bend(new THREE.MeshToonMaterial({color:opts.paint?0xffffff:color,map:opts.paint?surface(opts.paint,color):null,gradientMap:TOON,emissive:opts.glow?color:0x000000,emissiveIntensity:opts.glow??0}));m.shadowSide=THREE.FrontSide;this.mats.set(key,m)}
  return m
 }
 private fadedOf(m:THREE.MeshToonMaterial){
  const key='fade:'+m.uuid;let f=this.mats.get(key);if(!f){const c=m.clone();c.transparent=true;c.opacity=.32;c.depthWrite=false;bend(c);f=c;this.mats.set(key,f)}return f
 }
 private inkFor(color:number,w:number,behind=0){
  const key='ink:'+color+':'+w+':'+behind;let m=this.mats.get(key);if(!m){m=ink(color,w,behind);this.mats.set(key,m)}return m
 }
 private mesh(geo:THREE.BufferGeometry,color:number,opts:{flat?:boolean;glow?:number;shadow?:boolean;ink?:number|false;paint?:Paint;behind?:number}={}){
  // Faceted pieces (rocks, the roof): every face gets its own normal
  if(opts.flat){geo=geo.index?geo.toNonIndexed():geo;geo.computeVertexNormals()}
  const m=new THREE.Mesh(geo,this.soft(color,opts));m.castShadow=opts.shadow!==false;m.receiveShadow=true
  const w=opts.ink??(opts.shadow===false?false:this.inkW)
  if(w){const line=new THREE.Mesh(geo,this.inkFor(color,w,opts.behind));line.castShadow=false;m.add(line)}
  return m
 }
 /** Big glossy eyes with two shines and rosy cheeks; they blink now and then. */
 private face(g:THREE.Object3D,y:number,z:number,gap:number,r:number,cheeks=true){
  const eyes:THREE.Object3D[]=[]
  for(const side of [-1,1]){const ex=side*gap
   const e=this.mesh(new THREE.SphereGeometry(r,16,12),0x2a2030,{shadow:false});e.scale.set(1,1.3,.55);e.position.set(ex,y,z);e.userData.sy=1.3;g.add(e);eyes.push(e)
   for(const [hx,hy,hr] of [[.32,.38,.34],[-.28,-.34,.16]] as const){const hi=this.mesh(new THREE.SphereGeometry(r*hr,8,6),0xffffff,{shadow:false,glow:.8});hi.position.set(hx*r,hy*r,r*.9);e.add(hi)}
   if(cheeks){const b=this.mesh(new THREE.SphereGeometry(r*.95,12,8),0xff9fb4,{shadow:false});b.scale.set(1.3,.6,.25);b.position.set(ex*1.55,y-r*1.55,z-r*.2);g.add(b)}
  }
  this.blinkers.push({eyes,next:performance.now()+1500+Math.random()*3000})
 }
 /** One paint for every plain colour, and one pen for every line: the colour (and the line's weight) moves into the
  * shape itself, so shapes of different colours can be joined. */
 private pool=(m:THREE.Material):Pooled|null=>{
  const pen=m.userData as {pen?:THREE.Color;w?:number;behind?:number}
  if(pen.pen){const key='pens:'+pen.behind;let one=this.mats.get(key);if(!one){one=ink(0,0,pen.behind??0,true);this.mats.set(key,one)}return {material:one,color:pen.pen,pen:pen.w}}
  if(m instanceof THREE.MeshToonMaterial&&!m.map&&!m.emissive.getHex()){let one=this.mats.get('paints');if(!one){one=bend(new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true,gradientMap:TOON}));one.shadowSide=THREE.FrontSide;this.mats.set('paints',one)}return {material:one,color:m.color}}
  return null
 }
 /** Many small strokes as one mesh. */
 private clump(list:THREE.BufferGeometry[],color:number,ink:number|false,into:THREE.Object3D=this.scene){
  if(!list.length)return
  const m=this.mesh(mergeGeometries(list),color,{ink});m.castShadow=false;into.add(m);for(const g of list)g.dispose()
 }
 private add(obj:THREE.Object3D,x:number,y:number,z:number){obj.position.set(x,y,z);this.scene.add(obj);return obj}

 private build(){
  const {phase,season}=this.o,winter=season==='winter',autumn=season==='autumn',spring=season==='spring',sky=SKY[phase],s=this.scene,night=phase==='night'
  this.sky=skyPainting(sky.top,sky.low,phase);s.background=this.sky
  s.fog=new THREE.Fog(sky.fog,36,80)
  s.add(new THREE.HemisphereLight(winter?0xeaf2ff:0xe2f2ff,winter?0xc8d2e8:0xb7d69a,sky.hemi))
  const sun=new THREE.DirectionalLight(sky.sun,sky.sunI)
  sun.position.set(phase==='morning'?-14:phase==='evening'?15:7,24,14);sun.castShadow=true
  const big=Math.min(window.innerWidth,window.innerHeight)>700
  sun.shadow.mapSize.set(big?2048:1024,big?2048:1024);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:60});sun.shadow.bias=-.0012;sun.shadow.normalBias=.06;sun.shadow.radius=2
  s.add(sun);sun.shadow.autoUpdate=false;this.sun=sun
  const rnd=(()=>{let v=11;return ()=>{v=(v*16807)%2147483647;return v/2147483647}})()

  // ── The land: rounded cliffs, a beach, a raised terrace at the back, stepping stones up the middle
  const cliff=winter?0xc2a596:0xd2a176,sand=winter?0xefe9e4:0xf6dfae
  const small=!big,grass=bend(new THREE.MeshToonMaterial({map:ground(28,season,PATHS.map(p=>p.map(q=>[q[0],q[1]] as const)),small),gradientMap:TOON}))
  const shape=(pts:Vec[])=>new THREE.Shape(pts.map(p=>new THREE.Vector2(p.x,-p.z)))
  const slab=(pts:Vec[],depth:number,y:number,topMat:THREE.Material,side:THREE.Material,bevel:number,c:Vec,turns:number,tall:number)=>{
   const geo=new THREE.ExtrudeGeometry(shape(pts),{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:5,curveSegments:1})
   geo.rotateX(-Math.PI/2)
   // Wrap the painted stone round the sides as one band
   const pos=geo.attributes.position,uv=geo.attributes.uv,from=geo.groups[1].start
   for(let i=from;i<pos.count;i+=3){const us=[0,1,2].map(j=>Math.atan2(pos.getZ(i+j)-c.z,pos.getX(i+j)-c.x)/(Math.PI*2)),hi=Math.max(...us)
    us.forEach((u,j)=>uv.setXY(i+j,(hi-u>.5?u+1:u)*turns,pos.getY(i+j)/tall))}
   // The flat top is its own finely divided sheet: the world's curve moves corners, so a few big triangles would sag
   geo.clearGroups();for(const k of ['position','normal','uv']){const a=geo.attributes[k];geo.setAttribute(k,new THREE.BufferAttribute((a.array as Float32Array).slice(from*a.itemSize),a.itemSize))}
   const m=new THREE.Mesh(geo,side);m.position.y=y-depth-bevel;m.receiveShadow=true;m.castShadow=true;s.add(m)
   const lip=topMat===grass?[[.38,.05],[.7,.23]]:[],RINGS=14+lip.length,n=pts.length,v:number[]=[],t:number[]=[],idx:number[]=[]
   for(let j=0;j<=RINGS;j++)for(const p of pts){const f=Math.min(1,j/14),[out,drop]=j>14?lip[j-15]:[0,0],len=Math.hypot(p.x-c.x,p.z-c.z),x=c.x+(p.x-c.x)*(f+out*bevel/len),z=c.z+(p.z-c.z)*(f+out*bevel/len);v.push(x,y-drop*bevel+(out?.02:0),z);t.push(x,-z)}
   for(let j=0;j<RINGS;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;idx.push(a,b,b+n,a,b+n,a+n)}
   const top=new THREE.BufferGeometry();top.setAttribute('position',new THREE.Float32BufferAttribute(v,3));top.setAttribute('uv',new THREE.Float32BufferAttribute(t,2));top.setIndex(idx.reverse());top.computeVertexNormals()
   if(top.attributes.normal.getY(n*3)<0){top.setIndex(idx.reverse());top.computeVertexNormals()}
   for(let i=0;i<n;i++)top.attributes.normal.setXYZ(i,0,1,0)
   const sheet=new THREE.Mesh(top,topMat);sheet.receiveShadow=true;s.add(sheet)
  }
  const stoneWall=this.soft(cliff,{paint:'stone'}),beach=this.soft(sand,{paint:'plaster'}),O={x:0,z:0}
  slab(ring(R+BEACH),.6,-.42,beach,beach,.5,O,14,3)
  slab(ring(R),2.0,0,grass,stoneWall,.55,O,12,1.7)
  slab(PLATEAU,1.0,PLATEAU_TOP,grass,stoneWall,.38,PLATEAU_C,7,1.75)
  const turf=autumn?[0xa3913f,0xc3ae55,0xe0cd78]:spring?[0x82b358,0xa6d068,0xcbe585]:[0x86a84a,0xa9c65c,0xc9da74]
  // Grass (or a lip of snow) spills over every edge
  const spill=(pts:Vec[],c:Vec,out:number,y:number,every:number)=>{
   const dark:THREE.BufferGeometry[]=[],mid:THREE.BufferGeometry[]=[],light:THREE.BufferGeometry[]=[]
   pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length],n=Math.max(1,Math.round(Math.hypot(q.x-p.x,q.z-p.z)/every))
    for(let j=0;j<n;j++){const x=p.x+(q.x-p.x)*j/n,z=p.z+(q.z-p.z)*j/n,o=new THREE.Vector3(x-c.x,0,z-c.z).normalize(),side=new THREE.Vector3(-o.z,0,o.x)
     if(winter){if(j%2)continue;light.push(new THREE.SphereGeometry(1,8,6).scale(.24+rnd()*.12,.13+rnd()*.06,.24+rnd()*.1).translate(x+o.x*out*.72,y-.12,z+o.z*out*.72));continue}
     for(const [list,back,len] of [[dark,out*.96,.4],[mid,out*.72,.34],[light,out*.4,.26]] as const)
      list.push(blade(new THREE.Vector3(x+o.x*back,y-(list===dark?.2:list===mid?.09:.0),z+o.z*back),o.clone().multiplyScalar(list===light?1.1:.7).add(new THREE.Vector3(0,list===light?.25:-1,0)).addScaledVector(side,(rnd()-.5)*.9),new THREE.Vector3(o.x*.4,1,o.z*.4),len*(.7+rnd()*.7),.075+rnd()*.04))}})
   this.clump(dark,turf[0],.02);this.clump(mid,turf[1],false);this.clump(light,winter?0xfbfcff:turf[2],winter?.03:false)
  }
  spill(ring(R),O,.55,0,small?.2:.15);spill(PLATEAU.filter(p=>p.z<-4.4||Math.abs(p.x-STEPS.x)>.9),PLATEAU_C,.38,PLATEAU_TOP,small?.2:.14)
  // Wooden steps up to the terrace
  for(let i=0;i<5;i++){const h=PLATEAU_TOP/5*(i+1),deep=(STEPS.low-STEPS.high)/5,st=this.mesh(new RoundedBoxGeometry(STEPS.half*2,h+.1,deep+.1,2,.05),i%2?0xc98f58:0xdba56c,{paint:'wood',ink:.03});this.add(st,STEPS.x,h/2-.06,STEPS.low-deep*(i+.5))
   const edge=this.mesh(new RoundedBoxGeometry(STEPS.half*2+.08,.07,.09,2,.03),0xf0c48a,{ink:.024});this.add(edge,STEPS.x,h-.01,STEPS.low-deep*i+.05)
   if(winter){const sn=this.mesh(new RoundedBoxGeometry(STEPS.half*2-.2,.07,deep-.08,2,.03),0xfbfcff,{ink:false});this.add(sn,STEPS.x,h+.01,STEPS.low-deep*(i+.5)-.02)}}
  for(const sx of [-1,1])for(const [z,y] of [[STEPS.low-.05,0],[STEPS.high+.05,PLATEAU_TOP]] as const){const p=this.mesh(new THREE.CylinderGeometry(.075,.09,.75,8),0xb9814f,{paint:'wood',ink:.025});this.add(p,STEPS.x+sx*(STEPS.half+.1),y+.32,z)}

  // ── The sea, with a soft shallows colour and a gentle surf line
  this.water=new THREE.ShaderMaterial({
   uniforms:{uTime:{value:0},uBend:bendUniform,uDeep:{value:new THREE.Color(night?0x1d3a70:phase==='evening'?0x5f7fc0:0x4a9fdb)},uShallow:{value:new THREE.Color(night?0x35679a:phase==='evening'?0xb3bcd4:0x8fdce0)},uFog:{value:new THREE.Color(sky.fog)},uR:{value:R+BEACH}},
   vertexShader:`uniform float uTime;uniform vec3 uBend;varying vec3 vW;
    void main(){vec4 wp=modelMatrix*vec4(position,1.);wp.y+=sin(wp.x*.3+uTime*.8)*.04+cos(wp.z*.35+uTime*.6)*.04;
     vW=wp.xyz;float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;wp.y-=(dz*dz+dx*dx)*uBend.z;gl_Position=projectionMatrix*viewMatrix*wp;}`,
   fragmentShader:`uniform float uTime,uR;uniform vec3 uDeep,uShallow,uFog,uBend;varying vec3 vW;
    float isl(float a){return uR*(1.+.06*sin(3.*a+.6)+.04*sin(5.*a+2.1)+.02*sin(9.*a+.3));}
    void main(){float a=atan(vW.z,vW.x),d=length(vW.xz)-isl(a);
     float band=smoothstep(2.4,2.6,d+.2*sin(a*6.+uTime*.5))*.5+smoothstep(6.4,6.7,d)*.5;
     vec3 col=mix(uShallow,uDeep,band);
     float r1=abs(d-.35-.16*sin(uTime*1.2+a*7.)),r2=abs(d-1.5-.22*sin(uTime*.9+a*5.));
     float surf=(1.-smoothstep(.12,.17,r1))+(1.-smoothstep(.05,.09,r2))*.55;
     // Brush-drawn ripples: a short curved stroke here and there, drifting and fading
     vec2 q=vW.xz*vec2(.42,.95)+vec2(uTime*.05,0.),cell=floor(q),f=fract(q)-.5;float h=fract(sin(dot(cell,vec2(12.98,78.23)))*43758.5);
     f+=vec2(h-.5,fract(h*7.)-.5)*.4;float glint=(1.-smoothstep(.03,.06,abs(f.y+f.x*f.x*1.1)))*(1.-smoothstep(.16,.26,abs(f.x)))*step(.45,h)*(.32+.25*sin(uTime+h*30.))*smoothstep(1.6,2.6,d);
     col*=1.+.05*sin(vW.x*.7+sin(vW.z*.9)*1.6)*sin(vW.z*1.1+sin(vW.x*.5));
     col=mix(col,vec3(1.),clamp(surf+glint,0.,1.));
     float far=smoothstep(30.,74.,length(vW.xz-vec2(uBend.x,uBend.y)));gl_FragColor=vec4(mix(col,uFog,far),1.);
     #include <colorspace_fragment>
    }`,
  })
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(170,170,90,90),this.water);sea.rotation.x=-Math.PI/2;sea.position.y=-.55;s.add(sea)

  // ── Trees
  const snowCap=(r:number)=>this.mesh(new THREE.SphereGeometry(r,20,12,0,Math.PI*2,0,Math.PI*.42),0xfbfcff)
  const bark=0xa87048
  /** Leaves laid over the canopy's puffs like brush dabs: deeper below, sunny (or snowy) on top */
  const foliage=(t:THREE.Object3D,puffs:readonly (readonly number[])[],size:number,leaf:number)=>{
   const lists=[-.24,0,.34].map(()=>[] as THREE.BufferGeometry[]),snow:THREE.BufferGeometry[]=[],mid=new THREE.Vector3(0,puffs[0][1]*size,0)
   for(const [dx,dy,dz,r] of puffs){const c=new THREE.Vector3(dx,dy,dz).multiplyScalar(size)
    for(const d of around(Math.round((small?95:150)*r))){const p=c.clone().addScaledVector(d,r*size*.95)
     if(puffs.some(q=>q[0]!==dx&&p.distanceTo(new THREE.Vector3(q[0],q[1],q[2]).multiplyScalar(size))<q[3]*size*.86))continue
     const up=p.clone().sub(mid).normalize().lerp(d,.45),dir=d.clone().multiplyScalar(.5).add(new THREE.Vector3((rnd()-.5)*1.1,-.75,(rnd()-.5)*1.1)),lit=up.y*.8+up.z*.25+(rnd()-.5)*.5
     const b=blade(p,dir,up,(.24+rnd()*.12)*size,(.085+rnd()*.03)*size)
     if(winter&&up.y>.2+rnd()*.25)snow.push(b);else lists[lit>.42?2:lit>-.05?1:0].push(b)}}
   lists.forEach((l,i)=>this.clump(l,tone(leaf,[-.24,0,.34][i]).getHex(),i===2?false:.018,t));this.clump(snow,0xfbfcff,.018,t)
  }
  const roundTree=(x:number,z:number,y:number,size:number,leaf:number,kind:'apple'|'peach'='apple')=>{
   const t=new THREE.Group()
   const trunk=this.mesh(new THREE.CylinderGeometry(.15*size,.27*size,1.15*size,12),bark,{paint:'wood'});trunk.position.y=.55*size;t.add(trunk)
   for(const a of [.4,2.4,4.6]){const root=this.mesh(new THREE.SphereGeometry(.13*size,10,8),bark,{paint:'wood'});root.scale.set(1.5,.7,1);root.rotation.y=-a;root.position.set(Math.cos(a)*.24*size,.05,Math.sin(a)*.24*size);t.add(root)}
   const puffs=[[0,1.55,0,.8],[-.5,1.27,.15,.56],[.53,1.32,-.1,.58],[.06,2.02,.05,.55]] as const
   for(const [dx,dy,dz,r] of puffs){const b=this.mesh(new THREE.IcosahedronGeometry(r*size*.97,3),tone(leaf,-.2).getHex(),{paint:'leaf'});b.position.set(dx*size,dy*size,dz*size);t.add(b)}
   foliage(t,puffs,size,leaf)
   this.add(t,x,y,z);this.sway.push({o:t,p:x*1.7+z});this.obstacles.push({x,z,r:.55*size})
   // Fruit on the trees (not in winter): shake a tree to bring it down
   if(!winter){const fruit:THREE.Group[]=[]
    for(const [fx,fy,fz] of [[-.45,1.12,.76],[.42,1.36,.78],[.05,1.82,.72]] as const){const f=new THREE.Group()
     const ball=this.mesh(new THREE.SphereGeometry(.15,16,12),kind==='peach'?0xf7a57c:0xe2574c,{ink:.02});ball.position.y=.15;f.add(ball)
     const shine=this.mesh(new THREE.SphereGeometry(.035,8,6),0xfff4d8,{shadow:false});shine.position.set(-.06,.21,.12);f.add(shine)
     const leafy=this.mesh(new THREE.SphereGeometry(.06,8,6),0x7da446,{ink:.012});leafy.scale.set(1.6,.5,.8);leafy.position.set(.06,.31,0);f.add(leafy)
     f.position.set(fx*size,fy*size-.15,fz*size);t.add(f);fruit.push(f)}
    this.trees.push({x,z,r:.55*size,o:t,fruit,kind,shake:0})}
  }
  const pine=(x:number,z:number,y:number,size:number)=>{
   const t=new THREE.Group(),needle=0x5c9a5e
   const trunk=this.mesh(new THREE.CylinderGeometry(.14*size,.2*size,.6*size,10),bark,{paint:'wood'});trunk.position.y=.3*size;t.add(trunk)
   const lists=[-.24,0,.26].map(()=>[] as THREE.BufferGeometry[]),snow:THREE.BufferGeometry[]=[]
   for(const [r,h,yy] of [[1,1.3,.95],[.78,1.1,1.6],[.54,.9,2.2]] as const){
    const cone=this.mesh(new THREE.ConeGeometry(r*size*.86,h*size*.96,16),tone(needle,-.22).getHex(),{paint:'leaf'});cone.position.y=yy*size;t.add(cone)
    // Boughs in rows down each tier, the lowest hanging free
    for(let row=0;row<4;row++){const f=.3+row*.22,rr=r*size*.86*f,yr=(yy+h*.48-h*.96*f)*size,n=Math.max(5,Math.round(rr*(small?15:21)))
     for(let i=0;i<n;i++){const a=(i+(row%2)*.5+rnd()*.3)/n*Math.PI*2,o=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),up=o.clone().setY(.75)
      const b=blade(new THREE.Vector3(o.x*rr,yr,o.z*rr),o.clone().setY(-.85),up,(.3+rnd()*.1)*size,(.1+rnd()*.03)*size)
      if(winter&&row<3&&rnd()<.62-row*.13)snow.push(b);else lists[row===3?0:rnd()<.45?2:1].push(b)}}
   }
   lists.forEach((l,i)=>this.clump(l,tone(needle,[-.24,0,.26][i]).getHex(),i===2?false:.018,t));this.clump(snow,0xfbfcff,.018,t)
   if(winter&&y){const baubles=[0xe2574c,0xf2c14e,0x7fb0e0]
    for(let i=0;i<14;i++){const lv=[[.95,.6],[.74,1.3],[.5,1.98]][i%3],a=i*2.4;const b=this.mesh(new THREE.SphereGeometry(.085*size,12,8),baubles[i%3],{ink:.016,glow:sky.glow*.5});b.position.set(Math.cos(a)*lv[0]*size,lv[1]*size,Math.sin(a)*lv[0]*size);t.add(b)}
    const pts=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,q=(i%2?.13:.29)*size;if(i)pts.lineTo(Math.cos(a)*q,Math.sin(a)*q);else pts.moveTo(Math.cos(a)*q,Math.sin(a)*q)}
    const star=this.mesh(new THREE.ExtrudeGeometry(pts,{depth:.08,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2}),0xffd15a,{glow:.35,ink:.022});star.position.set(0,2.92*size,-.04);t.add(star)}
   this.add(t,x,y,z);this.sway.push({o:t,p:x*1.3-z});this.obstacles.push({x,z,r:.7*size})
  }
  const green=winter?0x86a86a:autumn?0xe0a03f:spring?0xa6cf5c:0x9cbf4f,pink=winter?0x86a86a:autumn?0xcf6a45:0xf4a9b8,gold=autumn?0xe8c04f:spring?0xf9c6d0:green
  roundTree(-7.6,-1.6,0,1.05,green);roundTree(-8.4,3.4,0,.95,gold);roundTree(8.6,3.6,0,1,pink,'peach')
  roundTree(-7.7,6.3,0,.9,autumn?pink:green);roundTree(6.4,6.9,0,.85,pink,'peach')
  roundTree(-3.6,-7.9,PLATEAU_TOP,1,pink,'peach');roundTree(2.6,-7.6,PLATEAU_TOP,.95,autumn?gold:green)
  pine(-.5,-6.6,PLATEAU_TOP,1.15);pine(-6.2,-4.8,0,1);pine(8.8,-.6,0,.9)

  // ── The cottage: stone footing, timbered walls, an arched door and a deep thatched roof (snowed over in winter)
  const house=new THREE.Group(),glow=sky.glow,beam=0xa86f42,put=(m:THREE.Object3D,x:number,y:number,z:number,rz=0)=>{m.position.set(x,y,z);m.rotation.z=rz;house.add(m);return m}
  const W=1.2,EAVE=1.35,PEAK=2.55,D=1.15,gable=new THREE.Shape([new THREE.Vector2(-W,0),new THREE.Vector2(W,0),new THREE.Vector2(W,EAVE),new THREE.Vector2(0,PEAK),new THREE.Vector2(-W,EAVE)])
  const wallGeo=new THREE.ExtrudeGeometry(gable,{depth:D*2,bevelEnabled:false});{const uv=wallGeo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.4,uv.getY(i)*.4)}
  put(this.mesh(wallGeo,0xf7e3c4,{paint:'plaster'}),0,0,-D)
  put(this.mesh(new RoundedBoxGeometry(W*2+.22,.34,D*2+.22,2,.08),0xb9a48f,{paint:'stone'}),0,.12,0)
  const timber=(w:number,h:number,x:number,y:number,z:number,rz=0)=>put(this.mesh(new RoundedBoxGeometry(w,h,.12,2,.03),beam,{paint:'wood',ink:.022}),x,y,z,rz)
  for(const sx of [-1,1])timber(.16,EAVE,sx*(W-.04),EAVE/2+.1,D+.02)
  timber(W*2,.14,0,EAVE+.06,D+.02);timber(.13,.8,0,EAVE+.5,D+.02)
  // Door: arched planks in a timber frame, with a round knob and a step
  const arch=(w:number,h:number)=>{const a=new THREE.Shape();a.moveTo(-w,0);a.lineTo(-w,h);a.absarc(0,h,w,Math.PI,0,true);a.lineTo(w,0);a.closePath();return a}
  const thick=(sh:THREE.Shape,depth:number)=>{const g=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2,curveSegments:14});return g}
  put(this.mesh(thick(arch(.4,.72),.06),beam,{paint:'wood',ink:.022}),-.42,.1,D)
  put(this.mesh(thick(arch(.31,.7),.06),0xc98a4c,{paint:'wood',ink:.016}),-.42,.1,D+.06)
  for(const dx of [-.1,.1])put(this.mesh(new THREE.BoxGeometry(.018,.84,.02),0x7a4130,{ink:false,shadow:false}),-.42+dx,.55,D+.15)
  put(this.mesh(new THREE.SphereGeometry(.05,10,8),0xf2c14e,{ink:.014}),-.22,.55,D+.18)
  put(this.mesh(new RoundedBoxGeometry(1.05,.16,.5,2,.05),0xd7a067,{paint:'wood',ink:.025}),-.42,.06,D+.36)
  // Window: four panes that glow after dusk, with a planter underneath
  put(this.mesh(new RoundedBoxGeometry(.66,.66,.1,2,.03),beam,{paint:'wood',ink:.02}),.55,.84,D+.02)
  for(const px of [-1,1])for(const py of [-1,1])put(this.mesh(new THREE.BoxGeometry(.23,.23,.04),glow?0xffd98a:0x9fd0e6,{glow:glow*.9,ink:false}),.55+px*.135,.84+py*.135,D+.08)
  put(this.mesh(new RoundedBoxGeometry(.78,.18,.22,2,.04),0xc07b4a,{paint:'wood',ink:.02}),.55,.44,D+.14)
  for(let i=0;i<6;i++)put(this.mesh(new THREE.SphereGeometry(.085,10,8),winter?0xfbfcff:[0xf08a94,0xffd982,0xfff3e0][i%3],{ink:.014}),.24+i*.125,.58+(i%2)*.05,D+.17)
  // Roof: two thick slopes of thatch, shaggy at the eaves, tied along the ridge
  const slope=Math.atan2(PEAK-EAVE,W),long=Math.hypot(PEAK-EAVE,W)+.55,straw=0xe2b04f
  for(const sx of [-1,1]){
   const side=new THREE.Group();side.position.set(0,PEAK+.12,0);side.rotation.z=-sx*slope;house.add(side)
   const roofGeo=new RoundedBoxGeometry(long,.26,D*2+.7,3,.12);{const uv=roofGeo.attributes.uv,pos=roofGeo.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getZ(i)*.55,-sx*pos.getX(i)*.42)}
   const th=this.mesh(roofGeo,straw,{paint:'thatch'});th.position.set(sx*long/2,0,0);side.add(th)
   const fringe:THREE.BufferGeometry[]=[],ends:THREE.BufferGeometry[]=[]
   for(let i=0;i<30;i++)fringe.push(blade(new THREE.Vector3(sx*(long-.1),-.02,-D-.3+i*(D*2+.6)/29),new THREE.Vector3(sx*1,-.35+rnd()*.3,(rnd()-.5)*.5),new THREE.Vector3(0,1,.2),.24+rnd()*.14,.07))
   for(const ez of [-1,1])for(let i=0;i<20;i++)ends.push(blade(new THREE.Vector3(sx*(.05+i*(long-.1)/19),-.02,ez*(D+.27)),new THREE.Vector3(sx*.7,-.5+rnd()*.3,ez*.9),new THREE.Vector3(0,1,.5*ez),.18+rnd()*.12,.065))
   this.clump(fringe,tone(straw,-.12).getHex(),.018,side);this.clump(ends,tone(straw,.12).getHex(),.018,side)
   if(winter){const sn=this.mesh(new RoundedBoxGeometry(long-.12,.17,D*2+.5,3,.08),0xfbfcff,{ink:.03});sn.position.set(sx*(long/2-.08),.16,0);side.add(sn)
    for(let i=0;i<7;i++){const lip=this.mesh(new THREE.SphereGeometry(.17+rnd()*.07,12,8),0xfbfcff,{ink:.02});lip.scale.y=.6;lip.position.set(sx*(long-.18),.13,-D-.1+i*(D*2+.2)/6);side.add(lip)}}
  }
  const ridge=this.mesh(new THREE.CapsuleGeometry(.17,D*2+.36,6,14),winter?0xfbfcff:straw,winter?{}:{paint:'thatch'});ridge.rotation.x=Math.PI/2;put(ridge,0,PEAK+.27,0)
  if(!winter)for(const rz of [-.95,0,.95])put(this.mesh(new THREE.TorusGeometry(.18,.035,8,18),0x9a6a3a,{ink:.014}),0,PEAK+.27,rz)
  put(this.mesh(new RoundedBoxGeometry(.4,1,.4,2,.05),0xb9a48f,{paint:'stone'}),.72,2.5,-.5)
  put(this.mesh(new RoundedBoxGeometry(.5,.14,.5,2,.05),winter?0xfbfcff:0x9a7f6b),.72,3.03,-.5)
  house.rotation.y=-.35;house.scale.setScalar(1.08);this.add(house,5.6,0,-3.2);this.obstacles.push({x:5.6,z:-3.2,r:1.9})
  if(!this.o.still)for(let i=0;i<4;i++){const p=new THREE.Mesh(new THREE.IcosahedronGeometry(.17,2),bend(new THREE.MeshBasicMaterial({color:night?0x9aa2cf:0xfffaf0,transparent:true,depthWrite:false})));p.userData.p=i/4;s.add(p);this.smoke.push(p)}
  if(glow){const lamp=new THREE.PointLight(0xffc477,1.6*glow,6,1.6);lamp.position.set(5.2,1.2,-1.4);s.add(lamp)}
  // ── The pond, ringed with stones; lily pads in summer, ice in winter
  const pool=this.mesh(new THREE.CylinderGeometry(1,1,.05,40).rotateY(Math.PI/2),winter?0xc6e2f2:night?0x3b6796:0x6fb8d6,{paint:'plaster',ink:false,shadow:false});pool.scale.set(POND.rx,1,POND.rz);this.add(pool,POND.x,.03,POND.z)
  for(let i=0;i<17;i++){const a=i/17*Math.PI*2+rnd()*.12,q=.17+rnd()*.13,m=this.mesh(new THREE.IcosahedronGeometry(q,1),winter?0xbdb4b8:0xc3a98f,{paint:'plaster',ink:.025});m.scale.set(1.2,.8,1);m.rotation.y=rnd()*3;this.add(m,POND.x+Math.cos(a)*POND.rx,.07,POND.z+Math.sin(a)*POND.rz)
   if(winter){const cap=snowCap(q*1.06);cap.scale.set(1.15,.75,1);this.add(cap,m.position.x,.1,m.position.z)}}
  for(const [px,pz,q] of [[-.7,.15,.26],[.35,-.45,.2],[.75,.4,.23]] as const){if(winter)break
   const pad=this.mesh(new THREE.CylinderGeometry(q,q,.03,20,1,false,.4,Math.PI*2-.7),0x8fb551,{ink:.014,shadow:false});this.add(pad,POND.x+px,.08,POND.z+pz)
   if(px<0){const petals:THREE.BufferGeometry[]=[];for(let i=0;i<8;i++){const a=i/8*Math.PI*2;petals.push(blade(new THREE.Vector3(0,0,0),new THREE.Vector3(Math.cos(a),.8,Math.sin(a)),new THREE.Vector3(Math.cos(a)*.4,1,Math.sin(a)*.4),.17,.05))}const lily=new THREE.Group();this.clump(petals,0xffd3dc,.012,lily);this.add(lily,POND.x+px,.1,POND.z+pz)}}
  if(winter)for(let i=0;i<4;i++){const st=this.mesh(new THREE.TorusGeometry(.3+i*.13,.008,4,24,1.2),0xffffff,{ink:false,shadow:false});st.rotation.x=-Math.PI/2;st.rotation.z=i*1.7;this.add(st,POND.x-.2+i*.15,.065,POND.z)}
  this.obstacles.push({x:POND.x-.65,z:POND.z,r:1.45},{x:POND.x+.65,z:POND.z,r:1.45})
  // Mailbox
  const mb=new THREE.Group(),post=this.mesh(new THREE.CylinderGeometry(.06,.07,.9,8),0xa86f42,{paint:'wood'});post.position.y=.45;mb.add(post)
  const box=this.mesh(new THREE.CapsuleGeometry(.2,.32,4,12),0xe86a5a);box.rotation.z=Math.PI/2;box.position.y=.98;mb.add(box)
  const flag=this.mesh(new THREE.BoxGeometry(.04,.22,.1),0xffd36a);flag.position.set(.2,1.12,.12);mb.add(flag)
  this.add(mb,8.0,0,-1.2);this.obstacles.push({x:8,z:-1.2,r:.4})
  // Fence along the left shore
  for(let i=0;i<7;i++){const a=2.55+i*.13,r=R-1.6,x=Math.cos(a)*r,z=Math.sin(a)*r
   const p=this.mesh(new THREE.CylinderGeometry(.07,.08,.7,8),0xc98f5c,{paint:'wood',ink:.026});this.add(p,x,.35,z);this.obstacles.push({x,z,r:.25})
   if(i<6){const a2=a+.13,x2=Math.cos(a2)*r,z2=Math.sin(a2)*r,len=Math.hypot(x2-x,z2-z)
    for(const y of [.28,.55]){const rail=this.mesh(new THREE.BoxGeometry(len,.06,.05),0xd9a56c,{paint:'wood',ink:.02});rail.position.set((x+x2)/2,y,(z+z2)/2);rail.rotation.y=-Math.atan2(z2-z,x2-x);s.add(rail)}}}
  // Lamp posts that light up after dusk
  for(const [x,z] of [[-2.4,1.1],[1.3,4.6],[3.3,-1.3]] as const){
   const lp=new THREE.Group(),pole=this.mesh(new THREE.CylinderGeometry(.06,.08,1.4,10),0x9a6540,{paint:'wood',ink:.026});pole.position.y=.7;lp.add(pole)
   const part=(g:THREE.BufferGeometry,c:number,y:number,o:{glow?:number;ink?:number}={})=>{const m=this.mesh(g,c,{ink:.022,...o});m.position.y=y;lp.add(m)}
   part(new THREE.CylinderGeometry(.19,.14,.07,12),0x8a5638,1.36);part(new THREE.CylinderGeometry(.15,.15,.3,12),0xffdf94,1.54,{glow:.25+glow*.9})
   for(let i=0;i<4;i++){const a=i*Math.PI/2+.78,m=this.mesh(new THREE.BoxGeometry(.03,.32,.03),0x8a5638,{ink:false});m.position.set(Math.cos(a)*.155,1.54,Math.sin(a)*.155);lp.add(m)}
   part(new THREE.ConeGeometry(.25,.17,12),winter?0xfbfcff:0xb06a44,1.78);part(new THREE.SphereGeometry(.045,8,6),0x8a5638,1.89)
   this.add(lp,x,0,z);this.obstacles.push({x,z,r:.25})
   if(glow){const l=new THREE.PointLight(0xffd08a,1.1*glow,4.5,1.8);l.position.set(x,1.5,z);s.add(l)}
  }
  // Rocks, faceted, round the shore and a few inland
  const stone=winter?0xbdb4b8:0xc3a083
  for(let i=0;i<20;i++){const a=rnd()*Math.PI*2,r=islandR(a,R+BEACH*.95),size=.3+rnd()*.42;if(Math.abs(a-JETTY.a)<.22)continue
   const m=this.mesh(new THREE.IcosahedronGeometry(size,1),stone,{paint:'plaster',ink:.032});m.position.set(Math.cos(a)*r,-.3,Math.sin(a)*r);m.rotation.set(rnd()*3,rnd()*3,rnd()*3);m.scale.y=.8;s.add(m);this.obstacles.push({x:m.position.x,z:m.position.z,r:size+.25})}
  for(const [x,z,size] of [[-6.2,1.4,.55],[4.9,1.6,.42],[-2.4,7.0,.38]] as const){const m=this.mesh(new THREE.IcosahedronGeometry(size,1),stone,{paint:'plaster',ink:.032});m.scale.set(1.05,.85,.9);m.rotation.y=x;this.add(m,x,size*.42,z);const pal=this.mesh(new THREE.IcosahedronGeometry(size*.5,1),stone,{paint:'plaster',ink:.028});this.add(pal,x+size*.95,size*.2,z+size*.45);if(!winter){const moss=this.mesh(new THREE.SphereGeometry(size*.6,12,8),0xa9c65c,{paint:'leaf',ink:.018});moss.scale.set(1,.35,.8);this.add(moss,x-size*.15,size*1.12,z-size*.1)};if(winter){const cap=snowCap(size*.85);cap.scale.y=.75;this.add(cap,x,size*.7,z)}this.obstacles.push({x,z,r:size+.3})}
  // Shells along the shore to pick up, and a little wooden jetty out into the sea
  for(let i=0;i<9;i++){const a=.05+i*.68+rnd()*.3,r=islandR(a,R+.95),p={x:Math.cos(a)*r,z:Math.sin(a)*r};if(!this.open(p,.1))continue
   const o=this.shell([0xffc6d0,0xfff0dc,0xffd9a8][i%3]),y=heightAt(p)+.02;o.rotation.y=rnd()*6;o.position.set(p.x,y,p.z);s.add(o);this.items.push({o,x:p.x,z:p.z,kind:'shell',y,floor:y,vy:0,gone:0})}
  {const a=JETTY.a,jetty=new THREE.Group(),wood=winter?0xcaa58a:0xd9a877
   for(let i=0;i<8;i++){const plank=this.mesh(new THREE.BoxGeometry(1.5,.12,.42),i%2?wood:0xcf9c6c,{paint:'wood',ink:.025});plank.position.set(0,.05,i*.48);jetty.add(plank)}
   for(const [px,pz] of [[-.72,.9],[.72,.9],[-.72,2.8],[.72,2.8]] as const){const post=this.mesh(new THREE.CylinderGeometry(.09,.1,1.2,8),0xa87a52,{paint:'wood',ink:.025});post.position.set(px,-.3,pz);jetty.add(post)}
   const r=islandR(a,R+.3);jetty.position.set(Math.cos(a)*r,-.1,Math.sin(a)*r);jetty.rotation.y=Math.PI/2-a;s.add(jetty)}
  // Where the left-hand path leads: a picnic blanket, or a campfire with log seats in the snow
  {const spot=new THREE.Group(),add=(m:THREE.Object3D,x:number,y:number,z:number)=>{m.position.set(x,y,z);spot.add(m);return m}
   if(winter){
    for(let i=0;i<9;i++){const a=i/9*Math.PI*2,q=this.mesh(new THREE.IcosahedronGeometry(.15,1),0xb5a9ab,{paint:'plaster',ink:.022});q.scale.y=.75;add(q,Math.cos(a)*.52,.07,Math.sin(a)*.52)}
    for(const a of [.3,1.35,2.4]){const l=this.mesh(new THREE.CylinderGeometry(.065,.075,.85,9),0x9a6540,{paint:'wood',ink:.02});l.rotation.set(Math.PI/2-.35,0,a);add(l,0,.16,0);l.rotation.order='ZXY'}
    for(const [r,h,c,y] of [[.27,.75,0xe8541c,.42],[.19,.55,0xff9a24,.36],[.1,.34,0xffdf70,.3]] as const){const f=this.mesh(new THREE.ConeGeometry(r,h,10),c,{glow:.75,ink:c===0xe8541c?.02:false,shadow:false});add(f,0,y,r*.35);this.flames.push(f)}
    for(const [x,z,ry] of [[-1.25,.1,Math.PI/2],[1.25,.1,Math.PI/2]] as const){const l=this.mesh(new THREE.CylinderGeometry(.2,.2,1.1,14),0xb07a4c,{paint:'wood',ink:.026});l.rotation.set(Math.PI/2,0,0);l.rotation.order='YXZ';l.rotation.y=ry-Math.PI/2;add(l,x,.17,z)}
    const fire=new THREE.PointLight(0xff9a4a,glow?3:1.1,5,1.5);add(fire,0,.9,.2)
   }else{
    // A checked cloth, a basket, a teapot and a plate of buns
    const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;g.fillStyle='#fff4e2';g.fillRect(0,0,256,256);g.fillStyle='rgba(224,104,92,.55)';for(let i=0;i<4;i++){g.fillRect(i*64,0,32,256);g.fillRect(0,i*64,256,32)}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping
    const cloth=new THREE.Mesh(new RoundedBoxGeometry(2.5,.05,1.9,2,.02),bend(new THREE.MeshToonMaterial({map:t,gradientMap:TOON})));{const uv=cloth.geometry.attributes.uv,q=cloth.geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,q.getX(i)*.7,q.getZ(i)*.7)}
    cloth.receiveShadow=true;const edge=this.mesh(new RoundedBoxGeometry(2.56,.04,1.96,2,.02),0xe0685c,{ink:.024});add(edge,0,.02,0);add(cloth,0,.035,0)
    const basket=this.mesh(new THREE.CylinderGeometry(.27,.21,.28,16),0xcf9a58,{paint:'thatch',ink:.022});basket.scale.x=1.3;add(basket,-.72,.2,-.5);const handle=this.mesh(new THREE.TorusGeometry(.25,.025,8,20,Math.PI),0xa8703c,{ink:.016});handle.scale.x=1.2;add(handle,-.72,.33,-.5)
    for(const [x,z,q] of [[-.84,-.5,0xe2574c],[-.62,-.46,0xf7a57c],[-.72,-.6,0x9cbf4f]] as const){const f=this.mesh(new THREE.SphereGeometry(.1,12,9),q,{ink:.016});add(f,x,.37,z)}
    const pot=this.mesh(new THREE.SphereGeometry(.17,18,12),0x9cc7d8,{paint:'plaster',ink:.02});pot.scale.y=.88;add(pot,.55,.2,-.42);const lid=this.mesh(new THREE.SphereGeometry(.035,8,6),0xe2574c,{ink:.012});add(lid,.55,.375,-.42)
    const spout=this.mesh(new THREE.ConeGeometry(.045,.2,8),0x9cc7d8,{ink:.014});spout.rotation.z=.85;add(spout,.36,.25,-.42);const ear=this.mesh(new THREE.TorusGeometry(.075,.018,6,14),0x9cc7d8,{ink:.012});add(ear,.73,.22,-.42)
    const plate=this.mesh(new THREE.CylinderGeometry(.24,.19,.035,20),0xfffdf6,{ink:.016});add(plate,.95,.08,.15);for(const [x,z] of [[.87,.12],[1.03,.1],[.95,.25]] as const){const b=this.mesh(new THREE.SphereGeometry(.085,12,8),0xe9b46a,{ink:.014});b.scale.y=.75;add(b,x,.14,z)}
   }
   spot.rotation.y=.12;this.add(spot,REST.x,0,REST.z);if(winter)this.obstacles.push({x:REST.x,z:REST.z,r:.75})}
  // A little sailboat tied up beside the jetty
  {const b=this.boat,hull=this.mesh(new THREE.SphereGeometry(.62,22,12,0,Math.PI*2,Math.PI/2,Math.PI/2),0xc0744a,{paint:'wood',ink:.03});hull.scale.set(.72,.72,1.45);hull.position.y=.3;b.add(hull)
   const deck=this.mesh(new THREE.CylinderGeometry(.6,.6,.04,26),0xe7b87c,{paint:'wood',ink:false});deck.scale.set(.7,1,1.42);deck.position.y=.27;b.add(deck);const rim=this.mesh(new THREE.TorusGeometry(.62,.045,8,30),0xfff1da,{ink:.02});rim.rotation.x=Math.PI/2;rim.scale.set(.72,1.45,1);rim.position.y=.31;b.add(rim)
   const mast=this.mesh(new THREE.CylinderGeometry(.035,.045,2,8),0xa8703c,{paint:'wood',ink:.018});mast.position.set(0,1.25,.1);b.add(mast)
   const sail=(pts:[number,number][],c:number)=>{const sh=new THREE.Shape();sh.moveTo(...pts[0]);sh.quadraticCurveTo(...pts[1],...pts[2]);sh.lineTo(...pts[3]);sh.closePath();const m=this.mesh(new THREE.ExtrudeGeometry(sh,{depth:.03,bevelEnabled:false,curveSegments:10}).rotateY(Math.PI/2),c,{ink:.022});b.add(m);return m}
   sail([[0,.55],[1.15,.75],[.05,2.15],[0,2.15]],0xfff6e4);sail([[-.2,.6],[-.75,.75],[-.18,1.95],[-.18,1.95]],0xf2a35c)
   const flag=this.mesh(new THREE.ConeGeometry(.07,.24,4),0xe2574c,{ink:.014});flag.rotation.x=-Math.PI/2;flag.position.set(0,2.24,-.02);b.add(flag)
   const d=R*jr+2.1,off=1.55;b.position.set(jx*d+jz*off,-.5,jz*d-jx*off);b.rotation.y=Math.atan2(jx,jz);s.add(b)}
  // Other islands, small and pale on the horizon, and gulls
  for(const [x,z,k] of [[-17,-33,.8],[15,-36,.95],[34,-25,.6]] as const){const isle=new THREE.Group(),far=(m:THREE.Mesh,px:number,py:number,pz=0)=>{m.position.set(px,py,pz);m.castShadow=m.receiveShadow=false;isle.add(m)}
   const hill=this.mesh(new THREE.SphereGeometry(3.2,24,10,0,Math.PI*2,0,Math.PI/2),winter?0xe9eef8:turf[1],{ink:.05});hill.scale.y=.5;far(hill,0,0);const bump=this.mesh(new THREE.SphereGeometry(1.9,20,10,0,Math.PI*2,0,Math.PI/2),winter?0xf6f8fd:turf[2],{ink:.05});far(bump,-.8,.7)
   const shore=this.mesh(new THREE.CylinderGeometry(3.5,3.8,.5,26),sand,{ink:.05});far(shore,0,-.15)
   for(const [tx,ty,tz] of [[1.2,1.7,.6],[2,1.2,.9],[-1.4,2.8,.3]] as const){const tr=this.mesh(new THREE.ConeGeometry(.5,1.3,9),winter?0x9db9a8:0x6da06a,{ink:.045});far(tr,tx,ty+.4,tz)}
   isle.scale.setScalar(k);this.add(isle,x,-.4,z)}
  for(let i=0;i<3;i++){const gull=new THREE.Group();for(const sx of [-1,1]){const w=new THREE.Group(),m=this.mesh(new THREE.SphereGeometry(.3,10,6),0xffffff,{ink:.02,shadow:false});m.scale.set(1,.14,.36);m.position.x=sx*.27;w.add(m);w.userData.wing=sx;gull.add(w)}const bd=this.mesh(new THREE.SphereGeometry(.13,10,8),0xffffff,{ink:.02,shadow:false});bd.scale.set(.8,.7,1.7);gull.add(bd);s.add(gull);this.gulls.push({o:gull,p:i*2.2})}
  // Flowers and bushes, or snow mounds, presents and a snowman in winter
  const walks=PATHS.flatMap(p=>new THREE.CatmullRomCurve3(p.map(([x,z])=>new THREE.Vector3(x,0,z))).getSpacedPoints(24)),onPath=(x:number,z:number)=>walks.some(w=>Math.hypot(w.x-x,w.z-z)<.75)
  if(!winter){
   const petals=[0xfffaf0,0xffd972,0xf59aa8,0xb9a4e0],byColour=petals.map(()=>[] as THREE.BufferGeometry[]),hearts:THREE.BufferGeometry[]=[],stems:THREE.BufferGeometry[]=[],tufts:THREE.BufferGeometry[]=[]
   for(let i=0;i<(spring?80:autumn?18:44);i++){const a=rnd()*Math.PI*2,r=2+rnd()*(R-3.5),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z})||heightAt({x,z})||onPath(x,z))continue
    stems.push(new THREE.CylinderGeometry(.025,.025,.28,5).translate(x,.14,z))
    for(let k=0;k<5;k++){const pa=k/5*Math.PI*2;byColour[i%4].push(new THREE.SphereGeometry(.075,10,8).scale(1,.55,1).translate(x+Math.cos(pa)*.085,.3,z+Math.sin(pa)*.085))}
    hearts.push(new THREE.SphereGeometry(.055,10,8).translate(x,.32,z))}
   for(let i=0;i<(small?150:230);i++){const a=rnd()*Math.PI*2,r=1+rnd()*(R-1.6),x=Math.cos(a)*r,z=Math.sin(a)*r;if(onPath(x,z)||onSteps({x,z})||!this.open({x,z}))continue
    const y=heightAt({x,z});for(const lean of [-.5,-.15,.2,.55])tufts.push(blade(new THREE.Vector3(x+lean*.16,y,z+rnd()*.04),new THREE.Vector3(lean,1,.1),new THREE.Vector3(lean*.4,1,.5),.2+rnd()*.12,.03))}
   const merged=(list:THREE.BufferGeometry[],color:number,ink:number|false=.025)=>{if(!list.length)return;const m=this.mesh(mergeGeometries(list),color,{ink});m.castShadow=false;s.add(m);for(const g of list)g.dispose()}
   petals.forEach((c,i)=>merged(byColour[i],c));merged(hearts,0xffc23d);merged(stems,turf[0],false);merged(tufts,tone(turf[0],.08).getHex(),.01)
   for(const [x,z] of [[-4.2,-2.6],[1.9,-3.1],[7.4,1.6]] as const){const b=new THREE.Group(),puffs=[[0,.36,0,.46],[.44,.28,.1,.35],[-.4,.27,.12,.33]] as const;for(const [dx,dy,dz,r] of puffs){const m=this.mesh(new THREE.IcosahedronGeometry(r*.96,3),tone(green,-.2).getHex(),{paint:'leaf'});m.position.set(dx,dy,dz);b.add(m)}foliage(b,puffs,1,autumn?0xb9a648:green);this.add(b,x,0,z);this.obstacles.push({x,z,r:.7})}
  }else{
   for(let i=0;i<16;i++){const a=rnd()*Math.PI*2,r=2+rnd()*(R-3.5),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z},.3)||heightAt({x,z})||onPath(x,z))continue;const m=this.mesh(new THREE.SphereGeometry(.3+rnd()*.3,16,10,0,Math.PI*2,0,Math.PI/2),0xfbfcff,{ink:.022});m.scale.y=.42;this.add(m,x,0,z)}
   for(const [x,z,col,size] of [[.95,-5.6,0xd9574b,.32],[-2,-5.7,0x6f9fd0,.26],[1.75,-6,0xf2c14e,.24]] as const){const p=new THREE.Group(),b=this.mesh(new THREE.BoxGeometry(size*2,size*1.6,size*2),col);b.position.y=size*.8;p.add(b);const rib=this.mesh(new THREE.BoxGeometry(size*2.05,size*1.65,size*.4),0xffffff);rib.position.y=size*.8;p.add(rib);p.rotation.y=rnd()*2;this.add(p,x,PLATEAU_TOP,z);this.obstacles.push({x,z,r:size+.25})}
   const sm=new THREE.Group(),body=this.mesh(new THREE.SphereGeometry(.55,20,14),0xffffff);body.position.y=.5;sm.add(body)
   const head=this.mesh(new THREE.SphereGeometry(.38,20,14),0xffffff);head.position.y=1.25;sm.add(head)
   const nose=this.mesh(new THREE.ConeGeometry(.07,.32,10),0xff8a3c);nose.rotation.x=Math.PI/2;nose.position.set(0,1.25,.48);sm.add(nose)
   for(const ex of [-.13,.13]){const e=this.mesh(new THREE.SphereGeometry(.045,8,8),0x2a2430);e.position.set(ex,1.37,.33);sm.add(e)}
   const scarf=this.mesh(new THREE.TorusGeometry(.33,.08,8,20),0xe86a5a);scarf.rotation.x=Math.PI/2;scarf.position.y=.95;sm.add(scarf)
   const hat=this.mesh(new THREE.CylinderGeometry(.22,.26,.32,16),0x3d4a7a);hat.position.y=1.68;sm.add(hat)
   for(const sx of [-1,1]){const arm=this.mesh(new THREE.CylinderGeometry(.025,.035,.6,6),bark,{ink:.014});arm.rotation.z=-sx*1.05;arm.position.set(sx*.62,.78,0);sm.add(arm)}
   this.add(sm,-3,0,4.1);this.obstacles.push({x:-3,z:4.1,r:.6})
  }

  if(autumn){
   // Pumpkins by the cottage and toadstools in the grass
   for(const [x,z,q] of [[3.95,-2.75,.34],[3.55,-2.35,.24],[-6.6,-3.2,.3]] as const){const p=new THREE.Group();for(let i=0;i<7;i++){const a=i/7*Math.PI*2,m=this.mesh(new THREE.SphereGeometry(q*.62,12,10),0xe58a3a,{ink:.02});m.scale.y=1.15;m.position.set(Math.cos(a)*q*.5,q*.62,Math.sin(a)*q*.5);p.add(m)}const st=this.mesh(new THREE.CylinderGeometry(.03,.05,.18,7),0x7d8a45);st.position.y=q*1.4;st.rotation.z=.3;p.add(st);this.add(p,x,0,z);this.obstacles.push({x,z,r:q+.3})}
   for(let i=0;i<14;i++){const a=rnd()*Math.PI*2,r=2+rnd()*(R-3.5),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z})||heightAt({x,z})||onPath(x,z))continue
    const q=.7+rnd()*.5,st=this.mesh(new THREE.CylinderGeometry(.045*q,.06*q,.2*q,8),0xfff1dc,{ink:.014}),cap=this.mesh(new THREE.SphereGeometry(.14*q,14,8,0,Math.PI*2,0,Math.PI/2),0xd0533f,{ink:.016});this.add(st,x,.1*q,z);this.add(cap,x,.18*q,z)
    for(const [dx,dy,dz] of [[0,.13,.03],[.07,.09,.06],[-.07,.09,.05]] as const){const d=this.mesh(new THREE.SphereGeometry(.022*q,6,5),0xfff6e6,{ink:false,shadow:false});this.add(d,x+dx*q,(.18+dy)*q,z+dz*q)}}
  }
  // Fish gliding under the lily pads
  if(!winter)for(let i=0;i<3;i++){const f=new THREE.Group(),c=[0xf08a4b,0xfff0dc,0xf2b34f][i],b=this.mesh(new THREE.SphereGeometry(.12,12,8),c,{ink:.012,shadow:false});b.scale.set(.55,.3,1.4);f.add(b);const tl=this.mesh(new THREE.SphereGeometry(.07,8,6),c,{ink:.012,shadow:false});tl.scale.set(.9,.2,.9);tl.position.z=-.21;f.add(tl);this.add(f,POND.x,.055,POND.z);this.koi.push({o:f,p:i*2.1})}

  // ── KONO, a soft cream puff
  const paws:THREE.Object3D[]=[],feet:THREE.Object3D[]=[]
  const k=new THREE.Group(),kb=new THREE.Group(),cream=this.o.fur,warm=night?.16:0 // KONO keeps its own colour after dark
  this.inkW=.026
  const body=this.mesh(new THREE.SphereGeometry(.52,32,22),cream,{paint:'fur',behind:.5,glow:warm});body.scale.set(1.04,.92,1);body.position.y=.52;kb.add(body)
  // Shaggy fur all round (never over its face), a little peak on top, and a paw at each side
  const coat:THREE.BufferGeometry[]=[],mid=new THREE.Vector3(0,.52,0)
  // What it wears lies on the fur, so the tufts underneath are left out
  const worn=this.o.outfit??'',under=(d:THREE.Vector3)=>worn==='ghost'?d.y>-.45:worn==='frankenstein'?d.y>.5:/beanie|chef|gradcap|crown|partyhat|sunhat|wizard|witch/.test(worn)?d.y>(worn==='partyhat'?.72:.48):/band|ears|muffs/.test(worn)?d.y>-.1&&Math.abs(d.z)<.26:false
  for(const d of around(150)){if(under(d)||d.y<-.7||d.z>.45&&Math.abs(d.x)<.8&&d.y<.78)continue
   coat.push(blade(mid.clone().add(new THREE.Vector3(d.x*.5,d.y*.44,d.z*.48)),d.clone().add(new THREE.Vector3((rnd()-.5)*.3,d.y>.8?.1:-.55,0)),d,.15+rnd()*.05,.06,.8))}
  if(!worn||/^(bow|flowers)$/.test(worn))for(const [x,l] of [[-.055,.17],[.01,.25],[.07,.16]] as const)coat.push(blade(new THREE.Vector3(x,.96,0),new THREE.Vector3(x*4+.1,1,.1),new THREE.Vector3(0,1,.4),l,.06,.9))
  const fur=this.mesh(mergeGeometries(coat),cream,{paint:'fur',ink:.03,behind:.5,glow:warm});kb.add(fur);for(const g of coat)g.dispose()
  for(const px of [-1,1]){const paw=this.mesh(new THREE.SphereGeometry(.135,16,12),tone(cream,.1).getHex(),{ink:.018,glow:warm});paw.scale.set(.9,1.05,.95);paw.position.set(px*.5,.4,.2);kb.add(paw);paws.push(paw)}
  this.face(kb,.6,.475,.19,.088)
  for(const mx of [-1,1]){const lip=this.mesh(new THREE.TorusGeometry(.036,.012,6,12,Math.PI),0x2a2228,{shadow:false});lip.rotation.z=Math.PI;lip.position.set(mx*.036,.5,.515);kb.add(lip)}
  for(const fx of [-.2,.2]){const f=this.mesh(new THREE.SphereGeometry(.13,14,10),0xf2a93a);f.scale.set(1.15,.55,1.35);f.position.set(fx,.06,.14);kb.add(f);feet.push(f)}
  {const cup=new THREE.Group(),mug=this.mesh(new THREE.CylinderGeometry(.095,.075,.14,16),0xfffdf6,{ink:.016});cup.add(mug);const h=this.mesh(new THREE.SphereGeometry(.026,8,6),0xe2574c,{ink:false,shadow:false});h.position.z=.085;cup.add(h);const tea=this.mesh(new THREE.CylinderGeometry(.08,.08,.01,14),0xc98a4c,{ink:false,shadow:false});tea.position.y=.068;cup.add(tea);cup.position.set(0,.33,.62);cup.visible=false;kb.add(cup);this.cup=cup}
  if(this.o.outfit)kb.add(outfitFigure(this.o.outfit,this.kit))
  k.add(kb);this.add(k,0,0,1.5);this.inkW=.04
  this.kono={group:k,body:kb,paws,feet,at:{x:0,z:1.5},yaw:0,step:0,y:0}

  // ── Friends
  const spots=[{x:-4,z:-1},{x:3,z:1.5},{x:-1.5,z:4.5}]
  this.inkW=.024
  this.o.friends.forEach((f,i)=>{
   const at=spots[i%spots.length],fig=this.figure(f.id)
   this.add(fig,at.x,0,at.z)
   this.walkers.push({id:f.id,name:f.name,mark:this.bang(),side:i%2?1:-1,trip:0,eyes:this.blinkers[this.blinkers.length-1]??null,joy:0,hiding:false,gifted:false,at:{...at},to:{...at},rest:1+i,body:fig,tag:this.nameTag(f.name),talkUntil:0,step:0})
  })
  this.inkW=.04

  this.flag=new THREE.Mesh(new THREE.RingGeometry(.26,.36,30).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xfffdf0,transparent:true,opacity:0,depthWrite:false})));this.flag.renderOrder=1;s.add(this.flag)
  // The pointer round KONO's feet towards the favor, and the fishing rod and float
  {const a=new THREE.Shape();a.moveTo(0,.3);a.lineTo(.2,-.12);a.quadraticCurveTo(0,-.02,-.2,-.12);a.closePath();const g=new THREE.ExtrudeGeometry(a,{depth:.05,bevelEnabled:true,bevelSize:.03,bevelThickness:.02,bevelSegments:2}).rotateX(-Math.PI/2).rotateY(Math.PI);g.scale(.8,.8,.8);this.arrow=this.mesh(g,0xffc94d,{glow:.3,ink:.022,shadow:false});this.arrow.visible=false;s.add(this.arrow)}
  {const pole=this.mesh(new THREE.CylinderGeometry(.018,.035,1.7,7),0xb9814f,{ink:.014});pole.position.set(.5,.95,.75);pole.rotation.x=.95;this.rod.add(pole);this.rod.visible=false;k.add(this.rod)
   const top=this.mesh(new THREE.SphereGeometry(.11,14,8,0,Math.PI*2,0,Math.PI/2),0xe2574c,{ink:.016}),low=this.mesh(new THREE.SphereGeometry(.11,14,8,0,Math.PI*2,Math.PI/2,Math.PI/2),0xfff8ec,{ink:.016}),halo=new THREE.Mesh(new THREE.RingGeometry(.2,.24,28).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7})));halo.name='ring';this.bob.add(top,low,halo);this.bob.scale.setScalar(1.6);this.bob.visible=false;s.add(this.bob)}
  // ── Butterflies by day, fireflies after dusk
  if(!winter&&!night&&phase!=='evening')for(let i=0;i<4;i++){
   const o=this.trinket('butterfly',[0xf59aa8,0xffd972,0xb9a4e0,0x8fc4e8][i]),wings=o.children.filter(c=>c.userData.wing)
   s.add(o);this.flutter.push({o,wings,c:{x:[-3,4,-6,2][i],z:[2,4,-1,-2][i]},r:1.2+i*.3,p:i*1.7,y:.9+(i%2)*.4})
  }
  if(glow&&!this.o.still){
   const n=46,pos=new Float32Array(n*3);for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,r=rnd()*(R-1.5);pos[i*3]=Math.cos(a)*r;pos[i*3+1]=.4+rnd()*1.6;pos[i*3+2]=Math.sin(a)*r}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.userData.base=pos.slice()
   const dot=document.createElement('canvas');dot.width=dot.height=32;const dg=dot.getContext('2d')!,rg=dg.createRadialGradient(16,16,0,16,16,15);rg.addColorStop(0,'rgba(255,250,190,1)');rg.addColorStop(.35,'rgba(255,226,120,.8)');rg.addColorStop(1,'rgba(255,220,100,0)');dg.fillStyle=rg;dg.fillRect(0,0,32,32)
   this.fireflies=new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(dot),size:.32,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.add(this.fireflies)
  }

  if((spring||autumn)&&!this.o.still){
   // Blossom or leaves drifting down
   const n=spring?90:70,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(rnd()-.5)*34;pos[i*3+1]=rnd()*14;pos[i*3+2]=(rnd()-.5)*34}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
   const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d')!;g.translate(24,24);g.rotate(.6);g.fillStyle=spring?'#f9bccb':'#dd7f3f';g.strokeStyle=spring?'#c97f8f':'#8f4a2c';g.lineWidth=3;g.beginPath();g.moveTo(-18,0);g.quadraticCurveTo(0,-16,18,0);g.quadraticCurveTo(0,16,-18,0);g.fill();g.stroke()
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;this.snow=new THREE.Points(geo,new THREE.PointsMaterial({map:t,size:.26,transparent:true,depthWrite:false}));s.add(this.snow)
  }
  if(winter&&!this.o.still){
   const n=700,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(rnd()-.5)*44;pos[i*3+1]=rnd()*16;pos[i*3+2]=(rnd()-.5)*44}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
   const dot=document.createElement('canvas');dot.width=dot.height=32;const dg=dot.getContext('2d')!,rg=dg.createRadialGradient(16,16,0,16,16,15);rg.addColorStop(0,'rgba(255,255,255,1)');rg.addColorStop(1,'rgba(255,255,255,0)');dg.fillStyle=rg;dg.fillRect(0,0,32,32)
   this.snow=new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(dot),color:0xffffff,size:.16,transparent:true,depthWrite:false}));s.add(this.snow)
  }
  // Join what never moves by itself, so there's far less to draw
  const eyes=new Set(this.blinkers.flatMap(b=>b.eyes)),fruit=this.trees.flatMap(t=>t.fruit)
  for(const f of fruit)batch(f,eyes,this.pool)
  for(const w of this.sway)batch(w.o,new Set(fruit),this.pool)
  batch(kb,new Set([...eyes,...paws,...feet,this.cup]),this.pool);for(const o of [...eyes,...paws,...feet,...this.items.map(i=>i.o),...this.koi.map(f=>f.o),this.boat,this.cup])batch(o,new Set(),this.pool);for(const w of this.walkers)batch(w.body,eyes,this.pool)
  batch(s,new Set<THREE.Object3D>([k,this.arrow,this.bob,sea,this.boat,...this.flames,...this.gulls.map(g=>g.o),...this.sway.map(w=>w.o),...this.walkers.flatMap(w=>[w.body,w.tag,w.mark]),...this.items.map(i=>i.o),...this.flutter.map(f=>f.o),...this.smoke,...this.koi.map(f=>f.o)]),this.pool,12)
 }

 /** "!": this friend could use a hand */
 private bang(){
  const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d')!;g.lineWidth=6;g.strokeStyle='#7a4130';g.fillStyle='#ffd25e'
  g.beginPath();g.moveTo(40,74);g.lineTo(48,90);g.lineTo(58,73);g.arc(48,42,34,1.25,Math.PI*2+1.85);g.closePath();g.fill();g.stroke();g.fillStyle='#7a4130';g.beginPath();g.roundRect(43,20,11,28,5);g.fill();g.beginPath();g.arc(48.5,59,6,0,7);g.fill()
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace
  const m=new THREE.Mesh(new THREE.PlaneGeometry(.75,.75),bend(new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})));m.renderOrder=3;m.visible=false;this.scene.add(m);return m
 }
 private kit:Kit={mesh:(geo,c,o)=>this.mesh(geo,c,o),clump:(l,c,w,into)=>this.clump(l,c,w,into),face:(o,y,z,gap,r,cheeks)=>this.face(o,y,z,gap,r,cheeks)}
 private figure(id:string){
  const g=friendFigure(id,this.kit)
  g.scale.setScalar(1.12);return g
 }
 private nameTag(name:string){
  const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d')!
  g.font='800 30px system-ui, sans-serif';const w=Math.min(240,g.measureText(name).width+40)
  g.fillStyle='rgba(255,252,244,.95)';g.beginPath();g.roundRect((256-w)/2,10,w,44,22);g.fill();g.fillStyle='#5a4636';g.textAlign='center';g.textBaseline='middle';g.fillText(name,128,33)
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.38),bend(new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})));m.renderOrder=2;this.scene.add(m);return m
 }

 private open(p:Vec,margin=0){
  if(onJetty(p))return true
  if(!inside(p,SHORE)||!onSteps(p)&&inside(p,BANK)&&!inside(p,TERRACE))return false
  return this.obstacles.every(o=>Math.hypot(p.x-o.x,p.z-o.z)>o.r+margin)
 }
 private resize(){
  const el=this.o.canvas.parentElement??this.o.canvas,w=el.clientWidth||1,h=el.clientHeight||1
  this.renderer.setSize(w,h,false);this.camera.aspect=w/h
  this.camera.fov=w/h<.8?44:32;this.camera.updateProjectionMatrix()
  // Cover the view with the square sky painting, keeping its top (where the clouds are)
  const a=w/h;if(a<1){this.sky.repeat.set(a,1);this.sky.userData.x=(1-a)/2;this.sky.offset.set((1-a)/2,0)}else{this.sky.repeat.set(1,1/a);this.sky.userData.x=0;this.sky.offset.set(0,1-1/a)}
 }

 /** Keeps the picture moving on slower phones: if frames take too long it draws a little softer, step by step. */
 private keepPace(gap:number){
  const p=this.pace;p.frame++;this.sun.shadow.needsUpdate=p.level<2||p.frame%2===0
  if(!gap||gap>1000)return
  p.n++;p.sum+=gap;if(p.n<50)return
  const mean=p.sum/p.n;p.n=p.sum=0
  if(mean>25&&p.level<3){p.level++;this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,[1.75,1.35,1.1,.85][p.level]));this.resize()}
 }
 private tick=(now:number)=>{
  if(this.stopped)return
  this.raf=requestAnimationFrame(this.tick)
  if(document.hidden||this.paused){this.last=now;return}
  const gap=this.last?now-this.last:0,dt=Math.min(.1,gap/1000),first=!this.last;this.last=now
  this.keepPace(gap)
  const k=this.kono,still=this.o.still
  // KONO walks where the stick points, turning to face the way it goes, with a little hop in its step
  const go=this.goal;let pull=this.steer
  if(go){
   const dx=go.at.x-k.at.x,dz=go.at.z-k.at.z,d=Math.hypot(dx,dz),th=this.thing;go.left-=dt;pull={x:0,y:0}
   const there=!!th&&(th.kind===go.want||(th.kind==='item'&&th.item===go.want)||(th.kind==='tree'&&th.tree===go.want)||((th.kind==='talk'||th.kind==='gift')&&th.w===go.want))
   if(there){this.goal=null;this.act()}
   else if(d<=go.reach||go.left<0)this.goal=null
   else{const way=Math.atan2(dx,dz),turn=[0,.45,.9,1.4,1.9,2.4].map(a=>way+a*go.side).find(a=>this.open({x:k.at.x+Math.sin(a)*.22,z:k.at.z+Math.cos(a)*.22}))
    if(turn===undefined)this.goal=null
    else{const v=Math.min(1,Math.max(.35,d/.5));pull={x:Math.sin(turn)*v,y:Math.cos(turn)*v}}}
  }
  const len=Math.hypot(pull.x,pull.y)
  if(len>.15){
   const sx=pull.x/Math.max(1,len),sz=pull.y/Math.max(1,len),step=Math.min(4*dt,go?Math.hypot(go.at.x-k.at.x,go.at.z-k.at.z):9)
   const tryAt=(p:Vec)=>this.open(p)&&(k.at=p,true)
   void(tryAt({x:k.at.x+sx*step,z:k.at.z+sz*step})||tryAt({x:k.at.x+sx*step,z:k.at.z})||tryAt({x:k.at.x,z:k.at.z+sz*step}))
   const want=Math.atan2(sx,sz);let d=want-k.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));k.yaw+=still?d:d*Math.min(1,dt*12)
   k.step+=dt*10;this.idle=0;if(this.resting){this.resting=false;for(const w of this.walkers){w.guest=false;w.rest=1+Math.random()*3}};if(this.line){this.line=null;this.o.onSay('','KONO wound the line back in.')}
  }else{k.step=0;this.idle+=dt}
  const hop=still||!k.step?0:Math.abs(Math.sin(k.step))*.12
  const lift=heightAt(k.at);k.y+=(lift-k.y)*(still||first?1:Math.min(1,dt*14))
  // A happy double hop with paws in the air when something goes well; looking about when nothing's happening
  const cheer=(now-this.joy)/1000,glad=this.joy>0&&cheer<.9,jump=glad&&!still?Math.abs(Math.sin(cheer/.9*Math.PI*2))*.42:0
  const look=still||this.idle<4||this.line||this.resting?0:Math.sin((this.idle-4)*.9)*Math.min(1,this.idle-4)*.45,swing=still?0:Math.sin(k.step)
  k.group.position.set(k.at.x,k.y+hop+jump,k.at.z);k.group.rotation.y=k.yaw+look
  k.body.scale.set(1+hop*.4-jump*.12,1-hop*.5+jump*.16,1+hop*.4-jump*.12);k.body.rotation.z=k.step?swing*.07:0
  k.paws.forEach((p,i)=>{const sd=i?1:-1;p.position.set(sd*(.5+(glad?.03:0)),glad?.74:.4+(k.step?Math.abs(swing)*.04:0),.2+(k.step?swing*sd*.16:0))})
  this.cup.visible=this.resting;if(this.resting){k.group.position.y-=.05;k.paws.forEach((p,i)=>p.position.set((i?1:-1)*.17,.33+(still?0:Math.max(0,Math.sin(now/1500)-.6)*.25),.55));this.cup.position.y=k.paws[0].position.y+.01}
  k.feet.forEach((f,i)=>{const sd=i?1:-1;f.position.z=(this.resting?.42:.14)-(k.step?swing*sd*.16:0);f.position.y=.06+(k.step?Math.max(0,swing*-sd)*.08:0)})
  // Fishing: the float bobs, dips when something bites, and waits a moment for you
  this.rod.visible=this.bob.visible=!!this.line
  if(this.line){const l=this.line,out=R*jr+5.6,wait=now-l.bite;if(l.state==='wait'&&wait>0){l.state='bite';this.o.onMoment('bite');this.o.onSay('','A bite! Reel it in!')}
   if(l.state==='bite'&&wait>2600){this.line=null;this.o.onSay('','It got away. Next time!');this.o.onMoment('miss')}
   const fly=still?1:Math.min(1,(now-l.at)/500),bit=l.state==='bite',ring=this.bob.getObjectByName('ring')!
   this.bob.position.set(k.at.x+(jx*out-k.at.x)*fly,-.5+Math.sin(fly*Math.PI)*1.6-(bit?.13+(still?0:Math.abs(Math.sin(now/70))*.05):0)+(still?0:Math.sin(now/400)*.03),k.at.z+(jz*out-k.at.z)*fly)
   ring.scale.setScalar(still?1:1+(now/(bit?260:900)%1)*(bit?2.4:1.4));this.rod.rotation.x=bit&&!still?Math.sin(now/50)*.05:0}
  // Friends amble about, stop now and then, and turn to whoever's talking to them
  let near:Walker|null=null,nearD=1.9
  // Walking kicks up little puffs of dust (or snow)
  if(k.step&&!still&&now-this.puffAt>170){this.puffAt=now
   const p=this.puffs.find(f=>f.life>=1)??(()=>{const o=new THREE.Mesh(new THREE.IcosahedronGeometry(.12,1),bend(new THREE.MeshBasicMaterial({color:this.o.season==='winter'?0xffffff:0xfff4dc,transparent:true,depthWrite:false})));this.scene.add(o);const f={o,life:1};this.puffs.push(f);return f})()
   p.life=0;p.o.position.set(k.at.x-Math.sin(k.yaw)*.3+(Math.random()-.5)*.2,lift+.08,k.at.z-Math.cos(k.yaw)*.3)}
  for(const p of this.puffs){if(p.life>=1){p.o.visible=false;continue}p.life=Math.min(1,p.life+dt*2.4);p.o.visible=true;p.o.scale.setScalar(.6+p.life*1.2);p.o.position.y+=dt*.25;(p.o.material as THREE.MeshBasicMaterial).opacity=.75*(1-p.life)}
  for(const h of this.hearts){h.life+=dt;if(h.life<0)continue;h.o.position.y+=dt*.5;h.o.scale.setScalar(Math.min(1,h.life*5));(h.o.material as THREE.MeshBasicMaterial).opacity=Math.max(0,1-Math.max(0,h.life-1)*1.5);h.o.quaternion.copy(this.camera.quaternion)}
  this.hearts=this.hearts.filter(h=>{if(h.life<2){return true}this.scene.remove(h.o);h.o.geometry.dispose();(h.o.material as THREE.Material).dispose();return false})
  // A tree between the camera and KONO turns see-through, so KONO is never lost behind it
  for(const w of this.sway){const o=w.o,dz=o.position.z-k.at.z,hide=dz>-.2&&dz<4&&o.position.y>=lift-.1&&Math.abs(o.position.x-k.at.x)<1.5
   if(hide!==!!w.faded){w.faded=hide;o.traverse(c=>{const m=c as THREE.Mesh;if(!m.isMesh)return
    const mat=m.material as THREE.Material;if(mat.side===THREE.BackSide){m.visible=!hide;return}
    if(hide){m.userData.solid=mat;m.material=this.fadedOf(mat as THREE.MeshToonMaterial)}else if(m.userData.solid)m.material=m.userData.solid as THREE.Material})}}
  // Trees wobble when shaken; fruit falls and bounces; picked-up things pop into the pocket
  for(const t of this.trees){const e=(now-t.shake)/1000;if(t.shake&&e<.7&&!still)t.o.rotation.z+=Math.sin(e*40)*.06*(1-e/.7)}
  for(const it of this.items){
   if(it.gone){const e=(now-it.gone)/250;it.o.scale.setScalar(Math.max(0,1+e*.6-e*e*1.6));it.o.position.y=it.y+e*.5;if(e>1)it.o.visible=false;continue}
   if(it.drift&&!still){const t=now/1000+it.drift;it.x+=Math.sin(t*.7)*dt*.35;it.z+=Math.cos(t*.9)*dt*.3;it.o.position.set(it.x,it.floor+Math.sin(t*2)*.14,it.z);it.o.rotation.y=Math.sin(t*.6)*.8;for(const c of it.o.children)if(c.userData.wing)c.rotation.z=(c.userData.wing as number)*Math.sin(t*15)*.8;continue}
   if(it.favor&&!still)it.o.position.y=it.floor+Math.abs(Math.sin(now/420+it.x))*.09
   else if(it.y>it.floor||it.vy){it.vy-=dt*14;it.y+=it.vy*dt;if(it.y<=it.floor){it.y=it.floor;it.vy=Math.abs(it.vy)>1.2?-it.vy*.35:0}it.o.position.y=it.y}
  }
  this.items=this.items.filter(it=>it.o.visible)
  let thing:Thing|null=null,thingD=Infinity
  for(const it of this.items){if(it.gone)continue;const d=Math.hypot(it.x-k.at.x,it.z-k.at.z)-(it.favor?.35:0);if(d<.95&&d<thingD){thingD=d;thing={kind:'item',item:it}}}
  if(!thing)for(const t of this.trees){if(!t.fruit.length)continue;const d=Math.hypot(t.x-k.at.x,t.z-k.at.z)-t.r;if(d<1&&d<thingD){thingD=d;thing={kind:'tree',tree:t}}}
  for(const w of this.walkers){
   const party=(now-w.joy)/1000,bounce=w.joy>0&&party<1.1&&!still?Math.abs(Math.sin(party/1.1*Math.PI*3))*.34:0
   const way_=HABIT[w.id]??HABIT.cat,busy=this.favor?.friend===w.id
   if(w.pastime){const p=w.pastime,e=(now-p.from)/1000
    if(busy||now>p.until&&now>w.talkUntil)this.rouse(w)
    else if(p.kind==='pond'&&!still&&now>w.talkUntil){
     // Out over the stones in one hop, round the pond, and back the same way
     p.next+=dt*.55;const a=p.next,x=POND.x+Math.cos(a)*POND.rx*.6,z=POND.z+Math.sin(a)*POND.rz*.55,on=Math.min(1,e/.7,(p.until-now)/700)
     w.at={x:p.edge.x+(x-p.edge.x)*Math.max(0,on),z:p.edge.z+(z-p.edge.z)*Math.max(0,on)};w.body.rotation.y=on<1?Math.atan2(x-p.edge.x,z-p.edge.z)+(e>1?Math.PI:0):Math.atan2(-Math.sin(a)*POND.rx,Math.cos(a)*POND.rz)
    }else if(p.kind==='nap'&&!still&&now>p.next){p.next=now+1500;this.snore(w)}
   }else if(now>w.talkUntil&&!w.hiding){
    const dx=w.to.x-w.at.x,dz=w.to.z-w.at.z,d=Math.hypot(dx,dz)
    if(d<.05){w.step=0;w.rest-=dt;if(w.guest){w.guest=false;w.joy=now;this.heart(w.at.x,w.at.z);w.body.rotation.y=Math.atan2(k.at.x-w.at.x,k.at.z-w.at.z)}if(w.rest<=0&&w.plan==='pond'){w.plan=undefined;w.rest=3;if(!busy&&Math.hypot(w.at.x-POND.x,w.at.z-POND.z)<3.4)w.pastime={kind:'pond',from:now,until:now+16000,edge:{...w.at},next:Math.atan2(w.at.z-POND.z,w.at.x-POND.x)}}
     else if(w.rest<=0&&!busy&&!still&&!this.resting&&Math.random()<.4){w.rest=2+Math.random()*3
      if(way_.likes==='nap'){w.pastime={kind:'nap',from:now,until:now+9000+Math.random()*7000,edge:{...w.at},next:now+900};if(w.eyes)w.eyes.asleep=true}
      else{const edge={x:POND.x-2.35,z:POND.z-.5};if(this.open(edge)){w.to=edge;w.trip=16;w.plan='pond';w.rest=0}}
     }else if(w.rest<=0){for(let i=0;i<12;i++){const a=Math.random()*Math.PI*2,r=Math.random()*(R-3),p={x:Math.cos(a)*r,z:Math.sin(a)*r};if(this.open(p,.4)&&Math.hypot(p.x-w.at.x,p.z-w.at.z)<6){w.to=p;w.trip=9;break}}w.rest=2+Math.random()*4}}
    else if(!still){const st=Math.min(d,way_.pace*dt),way=Math.atan2(dx,dz)
     // Straight there, or round whatever is in the way (always the same way round, so it gets past)
     const turn=[0,.5,1,1.5,2].map(a=>way+a*w.side).find(a=>this.open({x:w.at.x+Math.sin(a)*Math.max(st,.12),z:w.at.z+Math.cos(a)*Math.max(st,.12)}))
     w.trip-=dt
     if(turn===undefined||w.trip<0){w.to={...w.at};w.guest=false;w.side=-w.side}
     else{w.at={x:w.at.x+Math.sin(turn)*st,z:w.at.z+Math.cos(turn)*st};let q=turn-w.body.rotation.y;q=Math.atan2(Math.sin(q),Math.cos(q));w.body.rotation.y+=q*Math.min(1,dt*8);w.step+=dt*way_.beat}}
   }
   const afloat=w.pastime?.kind==='pond',e_=afloat?(now-w.pastime!.from)/700:0,out_=afloat?(w.pastime!.until-now)/700:0
   const up=heightAt(w.at)+(afloat&&!still?(e_<1?Math.sin(e_*Math.PI)*.55:out_<1&&out_>0?Math.sin(out_*Math.PI)*.55:(this.o.season==='winter'?.06:-.19)+Math.sin(now/500)*.025):0);w.body.position.set(w.at.x,up+bounce+(still?0:Math.abs(Math.sin(w.step))*way_.hop),w.at.z);w.body.rotation.z=still?0:Math.sin(w.step)*way_.rock
   w.tag.position.set(w.at.x,up+(w.body.userData.tall as number)*1.12+.42+bounce,w.at.z);w.tag.visible=!w.hiding;w.mark.position.set(w.at.x,up+(w.body.userData.tall as number)*1.12+.95+(still?0:Math.sin(now/300)*.06),w.at.z)
   const d=Math.hypot(w.at.x-k.at.x,w.at.z-k.at.z);if(w.hiding){if(d<1.5){near=w;nearD=0}}else if(d<nearD){nearD=d;near=w}
  }
  // What the button does: a line in the water first, then a friend right here, then the nearest thing, then a chat
  const who=near as Walker|null,fruit=this.pocket.apple?'apple':this.pocket.peach?'peach':''
  if(this.line)thing=this.line.state==='bite'?{kind:'reel'}:null
  else if(this.resting)thing=null
  else if(who?.hiding)thing={kind:'found',w:who}
  else if(who&&(!thing||nearD<=1.1&&!(thing.kind==='item'&&thing.item.favor)))thing=fruit&&!who.mark.visible&&who.mark.userData.met&&!who.gifted?{kind:'gift',w:who,fruit}:{kind:'talk',w:who}
  else if(!thing&&onJetty(k.at)&&alongJetty(k.at)>R*jr+.7)thing={kind:alongJetty(k.at)>R*jr+2.5?'cast':'sail'}
  else if(!thing&&Math.hypot(k.at.x-DOOR.x,k.at.z-DOOR.z)<1.15)thing={kind:'home'}
  else if(!thing&&Math.hypot(k.at.x-REST.x,k.at.z-REST.z)<1.75)thing={kind:'rest'}
  const label=!thing?(this.line?'Wait for a bite…':this.resting?'Walk to get up':null):thing.kind==='item'?(thing.item.drift?'Catch the ':'Pick up the ')+thing.item.kind:thing.kind==='tree'?'Shake the tree':thing.kind==='found'?'Found you, '+thing.w.name+'!':thing.kind==='gift'?'Give '+thing.w.name+(thing.fruit==='apple'?' an apple':' a peach'):thing.kind==='home'?'Go inside':thing.kind==='sail'?'Sail to the Lantern Isles':thing.kind==='rest'?(this.o.season==='winter'?'Sit by the fire':'Have a picnic'):thing.kind==='cast'?'Cast a line':thing.kind==='reel'?'Reel it in!':'Talk to '+thing.w.name
  this.thing=thing
  if(label!==this.nearLabel){this.nearLabel=label;this.o.onNear(label,!!thing)}
  // While KONO helps with a favor, a little arrow at its feet points to the nearest of what's left
  let aim:Vec|null=null,aimD=Infinity
  if(this.favor)for(const p of this.favor.kind==='seek'?this.walkers.filter(w=>w.hiding).map(w=>w.at):this.items.filter(i=>i.favor&&!i.gone)){const d=Math.hypot(p.x-k.at.x,p.z-k.at.z);if(d<aimD){aimD=d;aim=p}}
  this.arrow.visible=!!aim&&aimD>1.6
  if(aim){const a=Math.atan2(aim.x-k.at.x,aim.z-k.at.z),out=1.1+(still?0:Math.sin(now/220)*.07);this.arrow.position.set(k.at.x+Math.sin(a)*out,k.y+.12,k.at.z+Math.cos(a)*out);this.arrow.rotation.y=a}
  // The camera follows KONO from above and behind; the world bends away from where it looks
  const slim=this.camera.aspect<.8,want=new THREE.Vector3(k.at.x*.82,k.y*.7,k.at.z*.8+.6+Math.max(0,k.at.z-5)*(slim?.55:.2)+(this.line&&slim?1.6:0))
  if(still||first)this.focus.copy(want);else this.focus.lerp(want,1-Math.pow(.02,dt))
  const narrow=this.camera.aspect<.8
  // The visit opens close on KONO and eases back; pinch, wheel or +/- brings you nearer
  this.intro=still?0:Math.max(0,this.intro-dt/1.6);const near_=this.zoom*(1-.42*this.intro*this.intro)
  this.camera.position.set(this.focus.x,this.focus.y+(narrow?15:11.5)*near_,this.focus.z+(narrow?15:14.5)*near_)
  this.camera.lookAt(this.focus.x,this.focus.y+.4,this.focus.z-(narrow?5.5:1.6)*near_)
  bendUniform.value.set(this.focus.x,this.focus.z,CURVE)
  this.water.uniforms.uTime.value=now/1000
  {const e=(now-((this.flag.userData.at as number|undefined)??-1e4))/600;this.flag.visible=e<1;if(e<1){this.flag.scale.setScalar(still?1:1.35-e*.6);(this.flag.material as THREE.MeshBasicMaterial).opacity=.95*(1-e)}}
  // Blinks, swaying trees, drifting clouds, butterflies and fireflies
  for(const b of this.blinkers){const left=b.next-now,shut=left<0&&left>-130||(b===this.blinkers[0]&&glad)||!!b.asleep;for(const e of b.eyes)e.scale.y=(e.userData.sy as number)*(shut?.12:1);if(left<=-130)b.next=now+2200+Math.random()*3800}
  if(!still){
   const t=now/1000
   for(const w of this.sway)w.o.rotation.z=Math.sin(t*.9+w.p)*.022
   this.sky.offset.x=(this.sky.userData.x as number)+t*.0025
   for(const p of this.smoke){const u=(t*.16+(p.userData.p as number))%1;p.position.set(5.6+.65+Math.sin(u*4+t*.3)*.18+u*.5,3.45+u*1.9,-3.5);p.scale.setScalar(Math.sin(Math.min(1,u*1.08)*Math.PI)*1.5+.01);(p.material as THREE.MeshBasicMaterial).opacity=.92}
   this.boat.position.y=-.5+Math.sin(t*1.1)*.05;this.boat.rotation.z=Math.sin(t*.8)*.05
   this.flames.forEach((f,i)=>f.scale.set(1+Math.sin(t*9+i)*.08,1+Math.sin(t*11+i*2)*.14,1))
   for(const g of this.gulls){const a=t*.11+g.p;g.o.position.set(Math.cos(a)*(15+g.p),5.4+Math.sin(t*.7+g.p)*.5,-17+Math.sin(a)*(8+g.p));g.o.rotation.y=-a;for(const c of g.o.children)if(c.userData.wing)c.rotation.z=(c.userData.wing as number)*(.12+Math.sin(t*4.5+g.p)*.38*Math.max(0,Math.sin(t*.6+g.p)))}
   for(const f of this.koi){const a=t*.35+f.p;f.o.position.x=POND.x+Math.cos(a)*POND.rx*.58;f.o.position.z=POND.z+Math.sin(a)*POND.rz*.55;f.o.rotation.y=Math.atan2(-Math.sin(a)*POND.rx,Math.cos(a)*POND.rz)+Math.sin(t*6+f.p)*.15}
   for(const f of this.flutter){const a=t*.5+f.p;f.o.position.set(f.c.x+Math.cos(a)*f.r,f.y+.5+Math.sin(t*2.3+f.p)*.18,f.c.z+Math.sin(a*1.3)*f.r);f.o.rotation.y=-a;const flap=Math.sin(t*16+f.p)*.9;f.wings[0].rotation.z=-flap;f.wings[1].rotation.z=flap}
   for(const w of this.walkers)if(!w.step){const nap=w.pastime?.kind==='nap';w.body.scale.set(nap?1.17:1.12,(nap?.96:1.12)+Math.sin(t*(nap?1.4:2.2)+w.side)*(nap?.035:.02),1.12)}else w.body.scale.set(1.12,1.12,1.12)
   if(!k.step&&!glad)k.body.scale.set(1,1+Math.sin(t*2)*.02,1)
   if(this.fireflies){const p=this.fireflies.geometry.attributes.position as THREE.BufferAttribute,a=p.array as Float32Array,base=this.fireflies.geometry.userData.base as Float32Array
    for(let i=0;i<a.length;i+=3){a[i]=base[i]+Math.sin(t*.7+i)*.5;a[i+1]=base[i+1]+Math.sin(t*1.3+i*.7)*.25;a[i+2]=base[i+2]+Math.cos(t*.6+i*1.3)*.5}
    p.needsUpdate=true;(this.fireflies.material as THREE.PointsMaterial).opacity=.75+Math.sin(t*3)*.25}
  }
  if(this.snow){const p=this.snow.geometry.attributes.position as THREE.BufferAttribute,a=p.array as Float32Array
   for(let i=0;i<a.length;i+=3){a[i+1]-=dt*((this.o.season==='winter'?1.1:.7)+(i%7)*.08);a[i]+=Math.sin(now/900+i)*dt*(this.o.season==='winter'?.2:.9);if(a[i+1]<-.4){a[i+1]=14+Math.random()*2;a[i]=this.focus.x+(Math.random()-.5)*44;a[i+2]=this.focus.z+(Math.random()-.5)*44}}
   p.needsUpdate=true}
  this.renderer.render(this.scene,this.camera)
  if(!this.shown){this.shown=true;this.o.onReady()}
 }
}
