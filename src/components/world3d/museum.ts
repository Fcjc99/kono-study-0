import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {BUGS,FISH,hintFor,RELICS,type IslandLife} from '../../store/islandLife'
import {batch} from './batch'
import {Gait} from './gait'
import {bugFigure,fishFigure,relicFigure} from './lifeFigures'
import {blade} from './paint'
import {bend,bendUniform,Studio,type KonoFigure,type Vec} from './studio'
import type {Moment,Phase} from './world'

/** The island's museum: one long hall with what KONO has met and found. The fish it has met swim in two tanks, the
 * bugs live in a glasshouse, and what it dug up stands on the shelves; everything still to be found has an empty
 * place. Thimble, the mole who looks after it, knows where to look. */
export type MuseumOptions={phase:Phase;look:string|null;outfit:string|null;still:boolean;calm:boolean;life:IslandLife
 onNear:(label:string|null,ready:boolean)=>void;onSay:(who:string,line:string)=>void;onMoment:(what:Moment)=>void;onLeave:()=>void}
const W=8.2,D=3.1,TALL=3.1
type Stop={at:Vec;label:string;say:()=>[string,string]}
type Swimmer={o:THREE.Group;p:number;y:number;z:number;from:number;to:number;pace:number;kind:string}

export class Museum extends Studio{
 private renderer:THREE.WebGLRenderer
 private o:MuseumOptions
 private camera=new THREE.PerspectiveCamera(32,1,.1,120)
 private kono:KonoFigure
 private gait=new Gait()
 private steer={x:0,y:0}
 private goal:{at:Vec;act:boolean;left:number;side:number}|null=null
 private stops:Stop[]=[]
 private near:Stop|'out'|null=null
 private label:string|null=''
 private solids:{x:number;z:number;hx:number;hz:number}[]=[]
 private fish:Swimmer[]=[]
 private bugs:{o:THREE.Group;p:number;air:boolean}[]=[]
 private bubbles:{o:THREE.Mesh;x:number;z:number;p:number}[]=[]
 private mole!:THREE.Group
 private moleAt:Vec={x:.2,z:-1.1}
 private hello=0
 private joy=0
 private far=17
 private zoom=1
 private focus=new THREE.Vector3(0,.7,.4)
 private turn=0
 constructor(renderer:THREE.WebGLRenderer,o:MuseumOptions){
  super();this.renderer=renderer;this.o=o;const s=this.scene,night=o.phase==='night',dusk=night||o.phase==='evening',l=o.life
  s.background=new THREE.Color(night?0x232a55:dusk?0x8a5f6a:0xf6e3c4)
  s.add(new THREE.HemisphereLight(night?0xc6cfff:0xfff6e6,0xcfae8a,night?1.25:1.75));const sun=new THREE.DirectionalLight(night?0xb8c6ff:0xfff0d0,night?.8:1.9);sun.position.set(-4,11,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-10,right:10,top:6,bottom:-6});sun.shadow.bias=-.001;sun.shadow.normalBias=.03;s.add(sun)
  const hall=new THREE.Group(),put=(g:THREE.BufferGeometry,c:number,x:number,y:number,z:number,opt:Parameters<Studio['mesh']>[2]={},into:THREE.Object3D=hall)=>{const m=this.mesh(g,c,{ink:.022,...opt});m.position.set(x,y,z);into.add(m);return m},box=(w:number,h:number,d:number)=>new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.18)
  // Floor of pale and rosy tiles, a deep green wall with a wooden rail, and a long blue runner from the door
  for(let i=0;i<14;i++)for(let j=0;j<5;j++)put(new RoundedBoxGeometry(1.2,.1,1.26,1,.03),(i+j)%2?0xf3e2c6:0xe6c9a8,-W+.6+i*1.17,-.05,-D+.63+j*1.25,{ink:.01})
  put(box(W*2+.5,TALL,.3),0x7fa99b,0,TALL/2,-D-.15,{paint:'plaster'});put(box(W*2+.5,1,.12),0x5f8a80,0,.5,-D+.04,{paint:'plaster',ink:.014});for(const [y,h] of [[1.02,.1],[TALL,.2],[.08,.16]] as const)put(box(W*2+.6,h,.24),0xb87a42,0,y,-D+.02,{paint:'wood'})
  for(const x of [-W-.12,W+.12]){put(box(.3,TALL,D*2+.3),0x7fa99b,x,TALL/2,0,{paint:'plaster'});put(box(.4,.2,D*2+.4),0xb87a42,x,TALL,0,{paint:'wood'})}
  for(const x of [-W/2-.6,W/2+.6])put(box(W-1.1,.5,.26),0xb87a42,x,.25,D+.12,{paint:'wood'})
  put(new RoundedBoxGeometry(1.7,.03,D*2-.5,1,.01),0x5b78b8,0,.02,.35,{ink:.012});put(new RoundedBoxGeometry(1.4,.034,D*2-.8,1,.01),0x7f9ad4,0,.024,.35,{ink:false})
  // Round windows high up, with whatever sky there is
  for(const x of [-W+1.2,W-1.2]){const g=new THREE.Mesh(new THREE.CircleGeometry(.44,28),bend(new THREE.MeshBasicMaterial({color:night?0x3a4690:dusk?0xffc59a:0xcfeaff})));g.position.set(x,2.45,-D+.03);hall.add(g);put(new THREE.TorusGeometry(.46,.07,9,30),0xb87a42,x,2.45,-D+.05,{paint:'wood'})}
  // ── The tanks ──
  const tank=(x:number,w:number,deep:number,low:number,water:number)=>{
   const h=1.75,y=.5,z=-D+.85,dz=1.35
   put(box(w+.3,.5,dz+.3),0xb87a42,x,.25,z,{paint:'wood'});put(box(w+.3,.16,dz+.3),0xb87a42,x,y+h+.05,z,{paint:'wood'})
   const back=new THREE.Mesh(new THREE.PlaneGeometry(w,h),bend(new THREE.MeshBasicMaterial({color:deep})));back.position.set(x,y+h/2,z-dz/2+.02);hall.add(back)
   put(box(w,.16,dz),low,x,y+.08,z,{ink:false});for(const sx of [-1,1])put(new THREE.CylinderGeometry(.05,.05,h,8),0xb87a42,x+sx*(w/2+.06),y+h/2,z+dz/2+.04,{paint:'wood'})
   for(let i=0;i<Math.round(w*2.2);i++){const px=x-w/2+.25+((i*.618)%1)*(w-.5),pz=z-.45+((i*.37)%1)*.55;if(i%3)this.clump(Array.from({length:4},(_,k)=>blade(new THREE.Vector3(px+(k-1.5)*.05,y+.12,pz),new THREE.Vector3((k-1.5)*.25,1,0),new THREE.Vector3(0,.2,1),.5+((i*7+k)%5)*.1,.045,.3)),i%2?0x5fae7a:0x3f8f78,.009,hall);else put(new THREE.SphereGeometry(.12+(i%4)*.03,10,8),[0xf59a8a,0xd3c4b4,0xb9a4e0][i%3],px,y+.18,pz,{ink:.012})}
   const glass=new THREE.Mesh(new THREE.BoxGeometry(w,h,dz),new THREE.MeshBasicMaterial({color:water,transparent:true,opacity:.2,depthWrite:false}));glass.position.set(x,y+h/2,z);glass.renderOrder=2;s.add(glass)
   const shine=new THREE.Mesh(new THREE.PlaneGeometry(.16,h*.8),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.3,depthWrite:false}));shine.position.set(x-w/2+.5,y+h/2,z+dz/2+.05);shine.rotation.z=-.22;shine.renderOrder=3;s.add(shine)
   for(let i=0;i<Math.round(w*2);i++){const b=this.mesh(new THREE.SphereGeometry(.03+(i%3)*.012,8,6),0xe8f7ff,{ink:false,shadow:false,glow:.5});s.add(b);this.bubbles.push({o:b,x:x-w/2+.3+((i*.41)%1)*(w-.6),z:z+((i*.29)%1-.5)*.6,p:i*.37})}
   this.solids.push({x,z,hx:w/2+.2,hz:dz/2+.2});return {x,y,z,w,h}
  }
  const sea=tank(-5.65,4.3,0x3f86c4,0xf0dcae,0x6fc2f0),pond=tank(-2,2.1,0x4f9a86,0xb99a6a,0x9fdcb8)
  const swim=(where:'sea'|'pond',t:typeof sea)=>FISH.filter(f=>(where==='sea'?f.where!=='pond':f.where===where)&&l.fish[f.id]).forEach((f,i,all)=>{
   const o=new THREE.Group(),b=fishFigure(f,this.kit,night),low=f.shape==='crab',size=(f.shape==='long'?.62:low?.8:.72);batch(b,new Set(),this.pool);b.traverse(m=>{m.receiveShadow=m.castShadow=false});b.scale.setScalar(size);b.position.y=-.3*size;o.add(b);s.add(o)
   this.fish.push({o,p:i*1.9,y:low?t.y+.36:f.shape==='flat'?t.y+.4:t.y+.55+((i*.618)%1)*(t.h-.85),z:t.z+.3-((i*.47)%1)*.55,from:t.x-t.w/2+.5,to:t.x+t.w/2-.5,pace:(low?.12:.3)+((i*7)%4)*.06*(all.length>4?1:.7),kind:f.shape})})
  swim('sea',sea);swim('pond',pond)
  // ── The shelves ──
  const sx=2.35;put(box(3.1,2.5,.5),0xa9682f,sx,1.25,-D+.35,{paint:'wood'})
  RELICS.forEach((r,i)=>{const c=i%4,row=Math.floor(i/4),x=sx-1.08+c*.72,y=1.78-row*.76;put(new RoundedBoxGeometry(.64,.66,.1,2,.04),0xf7e6c6,x,y+.27,-D+.62,{ink:.01,shadow:false});put(box(.7,.07,.42),0xc98842,x,y-.09,-D+.78,{paint:'wood',ink:.012})
   if(l.found['relic:'+r.id]){const f=relicFigure(r.id,this.kit);f.scale.setScalar(.95);f.position.set(x,y-.05,-D+.82);hall.add(f)}else{const q=put(new THREE.SphereGeometry(.05,10,8),0xd9bd92,x,y+.2,-D+.68,{ink:false,shadow:false});q.scale.set(1,1.6,.3)}})
  this.solids.push({x:sx,z:-D+.5,hx:1.6,hz:.65})
  // ── The glasshouse ──
  const gx=6.05,gz=-D+1.2;put(box(3.5,.5,2.1),0xb87a42,gx,.25,gz,{paint:'wood'});put(box(3.3,.1,1.9),0x7a5238,gx,.5,gz,{ink:false})
  for(let i=0;i<26;i++){const x=gx-1.5+((i*.618)%1)*3,z=gz-.8+((i*.37)%1)*1.4;this.clump(Array.from({length:5},(_,k)=>{const a=k/5*Math.PI*2+i;return blade(new THREE.Vector3(x,.5,z),new THREE.Vector3(Math.cos(a)*.7,1,Math.sin(a)*.7),new THREE.Vector3(0,1,.4),.3+(i%4)*.09,.06,.3)}),i%2?0x7fae4a:0x5f9a45,.009,hall);if(i%4===0){const p=put(new THREE.SphereGeometry(.085,10,8),[0xf59aa8,0xffd972,0xb9a4e0][i%3],x,.9+(i%3)*.08,z,{ink:.01});p.scale.y=.7}}
  for(let i=0;i<=4;i++){const x=gx-1.65+i*.825;for(const z of [gz-.95,gz+.95])put(new THREE.CylinderGeometry(.035,.035,1.6,8),0xfffaf0,x,1.3,z,{ink:.012});const a=put(new THREE.TorusGeometry(.95,.035,7,22,Math.PI),0xfffaf0,x,2.1,gz,{ink:.012});a.rotation.y=Math.PI/2}
  for(const z of [gz-.95,gz+.95])for(const y of [1.3,2.1]){const b=put(new THREE.CylinderGeometry(.03,.03,3.3,8),0xfffaf0,gx,y,z,{ink:.01});b.rotation.z=Math.PI/2}
  {const g=new THREE.Mesh(new THREE.CylinderGeometry(.95,.95,3.3,22,1,true,-Math.PI/2,Math.PI),new THREE.MeshBasicMaterial({color:0xdff6ff,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));g.rotation.z=Math.PI/2;g.rotation.y=0;g.position.set(gx,2.1,gz);g.renderOrder=2;s.add(g);const f=new THREE.Mesh(new THREE.PlaneGeometry(3.3,1.6),new THREE.MeshBasicMaterial({color:0xdff6ff,transparent:true,opacity:.16,depthWrite:false}));f.position.set(gx,1.3,gz+.95);f.renderOrder=2;s.add(f)}
  BUGS.filter(b=>l.found['bug:'+b.id]).forEach((b,i)=>{const o=new THREE.Group(),f=bugFigure(b,this.kit),wings=new Set<THREE.Object3D>();f.traverse(c=>{if(c.userData.wing)wings.add(c)});batch(f,wings,this.pool);f.scale.setScalar(1.15);o.add(f);s.add(o);this.bugs.push({o,p:i*1.7,air:b.kind!=='beetle'})})
  this.solids.push({x:gx,z:gz,hx:1.85,hz:1.15})
  // Pots by the door, and a bench to look from
  for(const x of [-1.6,1.6]){put(new THREE.CylinderGeometry(.27,.2,.42,14),0xc9694a,x,.21,D-.35,{paint:'plaster'});this.clump(Array.from({length:12},(_,k)=>{const a=k*2.4;return blade(new THREE.Vector3(x,.4,D-.35),new THREE.Vector3(Math.cos(a)*.8,1,Math.sin(a)*.8),new THREE.Vector3(0,1,.3),.55,.09,.3)}),0x6da544,.012,hall);this.solids.push({x,z:D-.35,hx:.25,hz:.25})}
  for(const x of [-4,4.2]){put(box(1.5,.12,.5),0x5b78b8,x,.42,1.1);for(const q of [-.55,.55])put(box(.14,.38,.42),0xb87a42,x+q,.19,1.1,{paint:'wood'});this.solids.push({x,z:1.1,hx:.75,hz:.25})}
  batch(hall,new Set(),this.pool);s.add(hall)
  this.mole=this.thimble();this.mole.position.set(this.moleAt.x,0,this.moleAt.z);s.add(this.mole);this.solids.push({...this.moleAt,hx:.3,hz:.3})
  this.kono=this.buildKono(o.look,o.outfit,dusk);this.kono.at={x:0,z:D-.1};this.kono.yaw=Math.PI;if(!o.still)this.goal={at:{x:0,z:1.3},act:false,left:3,side:1}
  this.blinkers.unshift(this.blinkers.pop()!)
  this.gait.onStep=(foot,pace)=>{if(pace>.75&&foot)this.puff(new THREE.Vector3(this.kono.at.x,.06,this.kono.at.z),0xfff4dc)}
  const count=(n:number,of:number)=>n+' of '+of,sf=FISH.filter(f=>f.where!=='pond'),pf=FISH.filter(f=>f.where==='pond'),got=sf.filter(f=>l.fish[f.id]),gotP=pf.filter(f=>l.fish[f.id]),gb=BUGS.filter(b=>l.found['bug:'+b.id]),gr=RELICS.filter(r=>l.found['relic:'+r.id])
  // Every look tells you about the next one along
  const tour=<T extends {name:string;says:string}>(list:T[],none:string,head:string)=>{let i=Math.floor(Math.random()*9);return ():[string,string]=>{if(!list.length)return ['',none];const x=list[i++%list.length];return [x.name,x.says+' '+head]}}
  const best=(f:{id:string})=>l.fish[f.id]?.best
  this.stops=[
   {at:{x:-5.65,z:-.85},label:'Look at the sea tank',say:tour(got.map(f=>({name:f.name,says:f.says+' The biggest KONO met was '+best(f)+' cm.'})),'Just bubbles so far. Fish off the jetty or go for a dive, and whoever KONO meets will come to live here.','('+count(got.length,sf.length)+')')},
   {at:{x:-2,z:-.85},label:'Look at the pond tank',say:tour(gotP.map(f=>({name:f.name,says:f.says+' The biggest KONO met was '+best(f)+' cm.'})),'Nobody’s in yet. Try fishing in the pond.','('+count(gotP.length,pf.length)+')')},
   {at:{x:.2,z:-.2},label:'Talk to Thimble',say:()=>{this.hello=performance.now();return ['Thimble',hintFor(l,Math.random())]}},
   {at:{x:2.35,z:-1.35},label:'Look at the shelves',say:tour(gr,'All dusted and ready. Dig where the ground sparkles to fill them.','('+count(gr.length,RELICS.length)+')')},
   {at:{x:6.05,z:-.35},label:'Look in the glasshouse',say:tour(gb,'Quiet in there. Catch a bug on the island and it’ll move in.','('+count(gb.length,BUGS.length)+')')},
  ]
 }
 /** Thimble, a small mole with round spectacles and a very neat waistcoat. */
 private thimble(){
  const g=new THREE.Group(),put=(geo:THREE.BufferGeometry,c:number,x:number,y:number,z:number,s:[number,number,number]=[1,1,1],opt:Parameters<Studio['mesh']>[2]={})=>{const m=this.mesh(geo,c,{ink:.018,...opt});m.position.set(x,y,z);m.scale.set(...s);g.add(m);return m},ball=(r:number)=>new THREE.SphereGeometry(r,20,14)
  put(ball(.36),0x7d6a72,0,.4,0,[1,1.12,.95]);put(ball(.25),0x7d6a72,0,.78,.03,[1.08,.95,1]);put(ball(.36),0x4f7d6a,0,.36,.03,[1.03,.85,.98]);put(ball(.17),0xfff4e2,0,.42,.27,[.75,1.05,.6],{ink:false})
  for(const y of [.32,.44])put(ball(.022),0xffc93c,0,y,.385,[1,1,1],{ink:false,shadow:false});put(ball(.12),0xf2dcc8,0,.72,.25,[1,.75,1.1]);put(ball(.055),0xf08a9a,0,.77,.38,[1.1,.85,1],{ink:.01})
  for(const s of [-1,1]){const r=put(new THREE.TorusGeometry(.085,.014,7,22),0xe0a83a,s*.1,.85,.255,[1,1,1],{ink:false});r.rotation.y=s*.2;put(ball(.09),0xf2c4b4,s*.4,.42,.12,[.8,1,1.1]);for(let i=-1;i<2;i++)put(new THREE.ConeGeometry(.02,.07,6),0xfff4e2,s*.41+i*.035,.4,.22,[1,1,1],{ink:false,shadow:false}).rotation.x=Math.PI/2;put(ball(.09),0xf2c4b4,s*.14,.04,.12,[1,.5,1.4]);put(ball(.06),0x7d6a72,s*.2,.94,0,[1,1,.6])}
  this.face(g,.86,.25,.1,.04,true);const eyes=new Set(this.blinkers[this.blinkers.length-1].eyes);batch(g,eyes,this.pool);return g
 }
 // What the house can do that the museum can't
 select(id:string|null){void id}
 setDecorating(on:boolean){void on}
 sync(house:unknown){void house}
 setStyle(style:unknown){void style}
 grab(u:number,v:number){void u;void v;return false}
 drag(u:number,v:number){void u;void v}
 drop(){/* nothing to put down */}
 setSteer(x:number,y:number){this.steer={x,y};if(x||y)this.goal=null}
 zoomBy(f:number){this.zoom=Math.min(1.5,Math.max(.6,this.zoom*f))}
 private open(p:Vec){
  if(Math.abs(p.x)<.5&&p.z>D-1&&p.z<D+.1)return true
  return Math.abs(p.x)<W-.5&&p.z>-D+.5&&p.z<D-.45&&this.solids.every(s=>Math.abs(p.x-s.x)>s.hx+.34||Math.abs(p.z-s.z)>s.hz+.34)
 }
 tap(u:number,v:number){
  const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(u*2-1,1-v*2),this.camera);const p=new THREE.Vector3();if(!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-.5),p))return
  // Tapping something on show walks KONO up to it
  const hit=p.z<-.35?this.stops.map(s=>({s,d:Math.abs(s.at.x-p.x)})).sort((a,b)=>a.d-b.d)[0]:null
  this.goal=p.z>D-.4&&Math.abs(p.x)<1.2?{at:{x:0,z:D-.1},act:true,left:8,side:1}:hit&&hit.d<2.4?{at:hit.s.at,act:true,left:9,side:1}:{at:{x:Math.max(-W+.6,Math.min(W-.6,p.x)),z:Math.max(-D+.6,Math.min(D-.6,p.z))},act:false,left:8,side:1}
 }
 act(){
  const n=this.near;if(!n)return
  this.goal=null;this.gait.stop();if(n==='out'){this.o.onMoment('gift');this.o.onLeave();return}
  const [who,line]=n.say();this.joy=performance.now();this.o.onMoment('pick');this.o.onSay(who,line);this.label=''
 }
 frame(now:number,dt:number,steps=1){for(let i=0;i<steps;i++)this.advance(now-(steps-1-i)*dt*1000,dt);bendUniform.value.set(0,0,0);this.renderer.render(this.scene,this.camera)}
 private advance(now:number,dt:number){
  const k=this.kono,still=this.o.still,g=this.goal,gait=this.gait,t=now/1000;let pull=this.steer
  if(g){
   const dx=g.at.x-k.at.x,dz=g.at.z-k.at.z,d=Math.hypot(dx,dz);g.left-=dt;pull={x:0,y:0}
   if(d<.16||g.left<0){this.goal=null;if(g.act&&d<.5){this.find();this.act()}}
   else{const way=Math.atan2(dx,dz),a=[0,.5,-.5,1,-1,1.5,-1.5].map(q=>way+q).find(q=>this.open({x:k.at.x+Math.sin(q)*.16,z:k.at.z+Math.cos(q)*.16}));if(a===undefined)this.goal=null;else{const m=Math.min(1,Math.max(.35,d/.5));pull={x:Math.sin(a)*m,y:Math.cos(a)*m}}}
  }
  const len=Math.hypot(pull.x,pull.y),asked=len>.15,top=Math.max(1,len);gait.push(dt,asked?pull.x/top:0,asked?pull.y/top:0,still,3.6)
  if(gait.speed>0){const x=gait.vx*dt,z=gait.vz*dt,at=(p:Vec)=>this.open(p)&&(k.at=p,true);if(!(at({x:k.at.x+x,z:k.at.z+z})||at({x:k.at.x+x,z:k.at.z})||at({x:k.at.x,z:k.at.z+z})))gait.stop()}
  if(asked)gait.face(k,Math.atan2(pull.x,pull.y),dt,still)
  const glad=this.joy>0&&now-this.joy<800;gait.pose(k,{now,dt,still,calm:this.o.calm,ground:0,jump:glad&&!still?Math.abs(Math.sin((now-this.joy)/800*Math.PI))*.25:0,glad})
  this.find();const label=!this.near?null:this.near==='out'?'Go outside':this.near.label;if(label!==this.label){this.label=label;this.o.onNear(label,!!label)}
  // Everyone at home
  for(const f of this.fish){
   const span=f.to-f.from,q=still?.3+((f.p*.37)%1)*.8:(t*f.pace/span*2+f.p)%2,go=q<1,x=f.from+span*(go?q:2-q),want=go?Math.PI/2:-Math.PI/2,s=f.kind==='crab'||f.kind==='horse'||f.kind==='jelly'
   let r=f.o.rotation.y;r+=(want-r)*(still?1:Math.min(1,dt*3.5));f.o.position.set(x,f.y+(still?0:Math.sin(t*(f.kind==='jelly'?1.6:.9)+f.p)*(f.kind==='crab'?.01:.07)),f.z);f.o.rotation.y=s?Math.sin(t*.4+f.p)*.5:r;if(!still){f.o.rotation.z=s?0:Math.sin(t*1.2+f.p)*.05;f.o.children[0].rotation.y=s?0:Math.sin(t*6+f.p)*.13;if(f.kind==='jelly')f.o.scale.set(1+Math.sin(t*3+f.p)*.07,1-Math.sin(t*3+f.p)*.1,1+Math.sin(t*3+f.p)*.07)}
  }
  for(const b of this.bubbles){const q=still?b.p%1:(t*.28+b.p)%1;b.o.position.set(b.x+Math.sin(t*2+b.p*9)*.04,.65+q*1.5,b.z);b.o.scale.setScalar(.6+q*.7)}
  this.bugs.forEach((b,i)=>{const a=t*(b.air?.45:.12)+b.p,x=6.05+Math.sin(a*1.3+i)*1.25,z=-D+1.2+Math.cos(a)*.6;b.o.position.set(x,b.air?1.35+Math.sin(a*2+i)*.45+(i%3)*.12:.56,z);b.o.rotation.y=Math.atan2(Math.cos(a*1.3+i)*1.6,-Math.sin(a)*.6);if(!still)b.o.traverse(c=>{if(c.userData.wing)c.rotation.z=(c.userData.wing as number)*Math.sin(t*15+i)*.8})})
  // Thimble looks up when KONO's near, nods while talking, and polishes the air otherwise
  const near=Math.hypot(k.at.x-this.moleAt.x,k.at.z-this.moleAt.z)<2.6,want=near?Math.max(-1,Math.min(1,Math.atan2(k.at.x-this.moleAt.x,k.at.z-this.moleAt.z))):Math.sin(t*.4)*.6;this.turn+=(want-this.turn)*Math.min(1,dt*4);const talk=now-this.hello<2600;this.mole.rotation.set(talk&&!still?Math.sin(t*9)*.07:0,this.turn,0);this.mole.scale.set(1.12,1.12*(1+(still?0:Math.sin(t*2.1)*.015)),1.12);this.mole.position.y=talk&&!still?Math.abs(Math.sin(t*7))*.05:0
  this.tickPuffs(dt);this.tickBlinks(now,glad);this.tickFloats(dt,this.camera)
  const slim=this.camera.aspect<.8,far=(slim?12.6:this.camera.aspect<1.25?15:13.4)*this.zoom,ease=still?1:1-Math.pow(.02,dt),edge=slim?W-1.9:W-5.2;this.far+=(far-this.far)*ease;this.focus.lerp(new THREE.Vector3(Math.max(-edge,Math.min(edge,k.at.x)),.95,k.at.z*.25-.5),ease)
  this.camera.position.set(this.focus.x,this.focus.y+this.far*.5,this.focus.z+this.far*.86);this.camera.lookAt(this.focus)
 }
 private find(){const k=this.kono.at;this.near=k.z>D-.75&&Math.abs(k.x)<.8?'out':this.stops.map(s=>({s,d:Math.hypot((s.at.x-k.x)*.55,s.at.z-k.z)})).filter(q=>q.d<.95).sort((a,b)=>a.d-b.d)[0]?.s??null}
 resize(aspect:number){this.camera.aspect=aspect;this.camera.fov=aspect<.8?44:32;this.camera.updateProjectionMatrix()}
 pose(){const was=this.kono.yaw;this.kono.group.rotation.y=0;this.renderer.render(this.scene,this.camera);this.kono.yaw=was}
 dispose(){this.clearAway(this.scene)}
}
