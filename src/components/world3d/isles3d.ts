import * as THREE from 'three'
import {CRITTERS,ISLES,TOYS,type Isle,type IsleId,type Material,type Point} from '../../store/lanternIsles'
import type {Light} from '../../store/konoWorld'
import {batch} from './batch'
import {critterFigure,keeperFigure} from './creatures'
import {friendFigure} from './friends'
import {Gait} from './gait'
import {inside,landOf,N,onHill,past,share,shore,world,CURVE,type Land} from './isleLand'
import {bouncerFigure,castleFigure,curioFigure,icePond,hutFigure,lanternFigure,moundFigure,palmFigure,pickFigure,stallFigure} from './isleProps'
import type {Spot} from './land'
import {museumFigure} from './lifeFigures'
import {blade,ground,skyPainting,type Season} from './paint'
import {lighthouseFigure} from './places'
import {scenery,seaRound} from './scenery'
import {bend,bendUniform,SKY,Studio,TOON,type KonoFigure} from './studio'

/** The Lantern Isles in the round, made of the same land, trees and light as KONO's own island: `IsleWorld` is one
 * isle to walk about on, `SeaChart` the sea with all of them on it. The game itself (what can be picked up, sketched
 * or lit) stays with the page (isles/IsleStage): it says where KONO is, and these draw it, and say where on the
 * screen each thing has come out so its button can sit there. */
const PHASE:Record<Light,'morning'|'afternoon'|'evening'|'night'>={dawn:'morning',day:'afternoon',dusk:'evening',night:'night'}
const dice=(seed:number)=>{let v=seed;return ()=>{v=(v*16807)%2147483647;return v/2147483647}}
export type Pin={x:number;y:number}
abstract class Scene3D extends Studio{
 protected renderer:THREE.WebGLRenderer
 protected camera=new THREE.PerspectiveCamera(32,1,.1,220)
 protected focus=new THREE.Vector3()
 protected night:boolean
 protected dark:boolean
 protected small=Math.min(window.innerWidth,window.innerHeight)<700
 protected water!:THREE.ShaderMaterial
 protected w=1
 protected h=1
 protected still:boolean
 private sky:THREE.CanvasTexture
 protected sun:THREE.DirectionalLight
 private sunAt:THREE.Vector3
 private ratio=0
 private slow=0
 private gaps:number[]=[]
 private last=0
 private fence:WebGLSync|null=null
 private sent=0
 private easy=0
 constructor(canvas:HTMLCanvasElement,light:Light,still:boolean){
  super();this.still=still
  const phase=PHASE[light],sky=SKY[phase];this.night=phase==='night';this.dark=sky.glow>0
  const r=this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.NeutralToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap
  this.sky=skyPainting(sky.top,sky.low,phase);this.scene.background=this.sky;this.scene.fog=new THREE.Fog(sky.fog,40,92);this.scene.add(new THREE.HemisphereLight(0xe2f2ff,0xb7d69a,sky.hemi))
  const sun=this.sun=new THREE.DirectionalLight(sky.sun,sky.sunI);sun.position.set(phase==='morning'?-14:phase==='evening'?15:7,24,14);sun.castShadow=true;const q=this.small?1024:2048;sun.shadow.mapSize.set(q,q);Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:60});sun.shadow.bias=-.0012;sun.shadow.normalBias=.06;sun.shadow.radius=2;this.sunAt=sun.position.clone();this.scene.add(sun,sun.target)
 }
 protected sea(lands:{c:Spot;r:number[]}[]){
  const phase=this.night?'night':this.dark?'evening':'day',sky=this.scene.fog as THREE.Fog
  this.water=seaRound(lands,{deep:phase==='night'?0x1d3a70:phase==='evening'?0x5f7fc0:0x4a9fdb,shallow:phase==='night'?0x35679a:phase==='evening'?0xb3bcd4:0x8fdce0,fog:'#'+sky.color.getHexString()})
  const m=new THREE.Mesh(new THREE.PlaneGeometry(190,190,96,96),this.water);m.rotation.x=-Math.PI/2;m.position.y=-.55;this.scene.add(m);return m
 }
 protected put(o:THREE.Object3D,p:Spot,y=0,turn=0){o.position.set(p.x,y,p.z);o.rotation.y=turn;this.scene.add(o);return o}
 /** Where a spot comes out on the screen, the curve of the world included. */
 pin(x:number,y:number,z:number):Pin{const dz=z-this.focus.z,dx=(x-this.focus.x)*.35,p=new THREE.Vector3(x,y-(dz*dz+dx*dx)*CURVE,z).applyMatrix4(this.camera.matrixWorldInverse)
  // Behind the camera: somewhere well below the screen, on its own side
  if(p.z>-1)return {x:this.w/2+p.x*this.w*.08,y:this.h*2}
  p.applyMatrix4(this.camera.projectionMatrix);return {x:(p.x+1)/2*this.w,y:(1-p.y)/2*this.h}}
 /** The spot on the ground under a place on the screen. */
 protected under(x:number,y:number):Spot|null{
  const o=this.camera.position,d=new THREE.Vector3(x/this.w*2-1,1-y/this.h*2,.5).unproject(this.camera).sub(o);if(d.y>-.001)return null
  let high=0,p={x:0,z:0};for(let i=0;i<5;i++){const t=(high-o.y)/d.y;p={x:o.x+d.x*t,z:o.z+d.z*t};const dz=p.z-this.focus.z,dx=(p.x-this.focus.x)*.35;high=-(dz*dz+dx*dx)*CURVE}
  return p
 }
 resize(w:number,h:number){
  if(!w||!h)return;this.w=w;this.h=h;this.ratio=Math.min(window.devicePixelRatio||1,[1.75,1.35,1.1,.85,.65,.5][this.slow]);this.renderer.setPixelRatio(this.ratio);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.fit(w/h);this.camera.updateProjectionMatrix()
  const a=w/h;if(a<1){this.sky.repeat.set(a,1);this.sky.offset.set((1-a)/2,0)}else{this.sky.repeat.set(1,1/a);this.sky.offset.set(0,1-1/a)}
 }
 protected abstract fit(aspect:number):void
 /** Whether it's time for another picture. On a slow device one waits for the last to be finished, and then a little
  * longer, so the page gets its turn; if they keep coming slowly, they're drawn a little softer. */
 private due(now:number):boolean{
  const gl=this.renderer.getContext() as WebGL2RenderingContext
  if(this.fence){if(now-this.sent<1500&&gl.getSyncParameter(this.fence,gl.SYNC_STATUS)===gl.UNSIGNALED)return false;gl.deleteSync(this.fence);this.fence=null;const took=now-this.sent;this.easy=took>60?now+Math.min(300,took*.4):0}
  if(now<this.easy)return false
  const gap=this.last?now-this.last:0;this.last=now;if(gap){this.gaps.push(gap);if(this.gaps.length>=(gap>200?5:45)){const usual=this.gaps.sort((a,b)=>a-b)[this.gaps.length>>1];this.gaps=[];if(this.slow<5&&usual>(this.slow<3?25:60)){this.slow=Math.min(5,this.slow+(usual>200?2:1));this.resize(this.w,this.h)}}}
  return true
 }
 protected abstract move(now:number,dt:number):void
 private before=0
 /** Draws the next picture if it's time; says whether it did. */
 draw(now:number):boolean{
  if(!this.due(now))return false
  const dt=this.before?Math.min(.12,(now-this.before)/1000):0;this.before=now;this.move(now,dt);this.tickBlinks(now,false);this.tickPuffs(dt);this.tickFloats(dt,this.camera)
  bendUniform.value.set(this.focus.x,this.focus.z,CURVE);this.water.uniforms.uTime.value=this.still?0:now/1000
  const c=this.sun.shadow.camera,step=(c.right-c.left)/this.sun.shadow.mapSize.x*4,x=Math.round(this.focus.x/step)*step,z=Math.round(this.focus.z/step)*step;this.sun.target.position.set(x,0,z);this.sun.position.copy(this.sunAt).add(this.sun.target.position);this.sun.target.updateMatrixWorld()
  this.renderer.render(this.scene,this.camera);const gl=this.renderer.getContext() as WebGL2RenderingContext;if(this.slow>=3||dt>.1){this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);this.sent=now;gl.flush()}
  return true
 }
 dispose(){this.clearAway(this.scene);for(const m of this.mats.values())m.dispose();this.sky.dispose();this.renderer.dispose();this.renderer.forceContextLoss()}
}

type Being={o:THREE.Group;at:Spot;y:number;tall:number;p:number;wings:THREE.Object3D[];sways:THREE.Object3D[];from:Spot;to:Spot;hop:number;water:boolean;fly:boolean;mood:'calm'|'ears'|'looking'}
export type IsleOptions={canvas:HTMLCanvasElement;isle:Isle;light:Light;still:boolean;look:string|null;outfit:string|null
 critters:{id:string;at:Point}[];friends:{id:string;at:Point}[];month:number}
export class IsleWorld extends Scene3D{
 private land:Land
 private kono:KonoFigure
 private gait=new Gait()
 private beings=new Map<string,Being>()
 private picks=new Map<number,THREE.Group>()
 private mound:THREE.Group
 private lamp:ReturnType<typeof lanternFigure>
 private lampLight:THREE.PointLight
 private lampAt:Spot
 private halo=haloFigure()
 private lit=0
 private want=0
 private swaying:{o:THREE.Object3D;p:number;shook?:number}[]=[]
 private curios=new Map<string,{o:THREE.Object3D;shook:number}>()
 private air:THREE.InstancedMesh|null=null
 private cheer=0
 private pad=0
 private seeing:Spot|null=null
 private first=true
 private mould=new THREE.Object3D()
 private tops=new Map<string,number>()
 private o:IsleOptions
 private toy:{at:Spot;castle?:ReturnType<typeof castleFigure>;cap?:THREE.Group;ice?:boolean;step:number;when:number}
 private toyG!:THREE.Object3D
 private hopAt=-1e9
 private skate=-1e9
 private joy=-1e9
 private perch=0
 /** The skate has only just begun: KONO's last step onto the ice isn't it walking off */
 private off=false
 private stood:Spot={x:0,z:0}
 private slid:Spot={x:0,z:0}
 /** What has been shaken out of a tree: leaves flutter down, snow comes down in lumps */
 private falling:{x:number;y:number;z:number;vx:number;vy:number;vz:number;floor:number;spin:number;drop:number;at:number;landed:number}[]=[]
 private fallen!:THREE.InstancedMesh
 private grown=[1,0,0,0]
 constructor(o:IsleOptions){
  super(o.canvas,o.light,o.still);this.o=o
  const {isle}=o,s=this.scene,land=this.land=landOf(isle),rnd=dice(isle.name.length*131+7),snow=isle.id==='snow',sandy=isle.id==='beach',small=this.small,season:Season=snow?'winter':isle.id==='forest'&&(o.month>=9&&o.month<=11)?'autumn':isle.id==='forest'?'spring':'summer',autumn=season==='autumn'
  const at=(q:Point)=>world(q),lampAt=this.lampAt=at(isle.lantern),stall=at(isle.stall),keeper=at(isle.keeper.at)
  // Snow keeps some of its white when the sky turns orange
  if(snow&&this.dark&&!this.night)this.sun.color.lerp(new THREE.Color(0xffeef4),.6)
  // ── The land
  const start=at({x:(isle.lantern.x+isle.ground[isle.ground.length-2].x)/2,y:.62}),mid=(a:Spot,b:Spot,k:number,off:number):[number,number]=>[a.x+(b.x-a.x)*k+off,a.z+(b.z-a.z)*k+off*.6]
  const paths=[[[start.x,start.z+3.4],[start.x,start.z],mid(start,lampAt,.5,.5),[lampAt.x+.2,lampAt.z+.9]],[[lampAt.x+.2,lampAt.z+1],mid(lampAt,stall,.5,.6),[stall.x,stall.z+1.5]]] as [number,number][][]
  const turf=autumn?[0xa3913f,0xc3ae55,0xe0cd78]:season==='spring'?[0x6f9f50,0x94c062,0xbdd97c]:[0x86a84a,0xa9c65c,0xc9da74],grass=bend(new THREE.MeshToonMaterial({map:ground(44,season,sandy?[]:paths,small),gradientMap:TOON}))
  const make=scenery({kit:this.kit,scene:s,winter:snow,small,rnd,turf,grass}),wall=this.soft(snow?0xc2a596:sandy?0xe0b98a:0xc79a74,{paint:'stone'}),sand=this.soft(snow?0xefe9e4:0xf6dfae,{paint:'plaster'}),h=land.hill,O=land.c
  make.slab(shore(land,sandy?2.1:1.4),.6,-.42,sand,sand,.5,O,14,3)
  if(sandy)make.slab(shore(land,0),1.4,0,sand,sand,.5,O,12,2.4);else{make.slab(shore(land,0),2,0,grass,wall,.55,O,12,1.7);make.spill(shore(land,0),O,.55,0,small?.22:.16)}
  const oval=(p:Spot,rx:number,rz:number,n=44):Spot[]=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,q=1+.06*Math.sin(a*3+p.x);return {x:p.x+Math.cos(a)*rx*q,z:p.z+Math.sin(a)*rz*q}})
  make.slab(oval(h,h.rx,h.rz),1,h.h,grass,wall,.36,h,6,1.7);make.spill(oval(h,h.rx,h.rz),h,.36,h.h,small?.2:.15)
  const mounds:{p:Spot;r:number}[]=[]
  if(sandy)for(const q of [isle.curios[0].at,isle.curios[4].at,isle.curios[3].at]){const p=at(q),d=Math.hypot(p.x-O.x,p.z-O.z),m={p:{x:p.x-(p.x-O.x)/d*.2,z:p.z-(p.z-O.z)/d*.2},r:1.75};if(onHill(land,p,1.2))continue;mounds.push(m);const edge=oval(m.p,m.r,m.r*.8,30);make.slab(edge,.3,.16,grass,sand,.16,m.p,3,1);make.spill(edge,m.p,.16,.16,.16)}
  const high=(p:Spot)=>onHill(land,p)?h.h:mounds.some(m=>Math.hypot((p.x-m.p.x)/m.r,(p.z-m.p.z)/(m.r*.8))<.95)?.16:0
  this.water=this.sea([{c:land.c,r:shore(land,sandy?2.6:1.9).map(p=>Math.hypot(p.x-O.x,p.z-O.z))}]).material as THREE.ShaderMaterial
  // ── Things with a place of their own
  this.lamp=lanternFigure(this.kit,snow);this.put(this.lamp.g,lampAt,0,-.25);this.lampLight=new THREE.PointLight(0xffc765,0,16,1.3);this.lampLight.position.set(lampAt.x+.75,2.2,lampAt.z+.35);s.add(this.lampLight,this.halo);this.halo.position.set(lampAt.x+.8,1.95,lampAt.z+.55)
  const st=stallFigure(this.kit,isle.id);this.put(st,stall,high(stall),stall.x>O.x?-.35:.35)
  for(const c of isle.curios){const p=at(c.at),f=c.id==='pine'?make.pine(1.35,null):curioFigure(this.kit,c.id,this.dark?1:0);if(c.id==='oak'){const top=new THREE.Group(),puffs=[[0,1.55,0,.85],[-.62,1.3,.15,.6],[.64,1.34,-.05,.62],[.08,2.05,.05,.6],[.05,1.25,.5,.5]] as const;for(const [x,y,z,r] of puffs){const b=this.mesh(new THREE.IcosahedronGeometry(r*1.95,3),autumn?0xb9772f:0x6f9f50,{paint:'leaf'});b.position.set(x*2,y*2,z*2);top.add(b)}make.foliage(top,puffs,2,autumn?0xe0a03f:0x9cbf4f);f.add(top)}
   batch(f,new Set(),this.pool);this.put(f,p,high(p),(p.x-O.x)*-.03);this.curios.set(c.id,{o:f,shook:0});this.tops.set(c.id,c.id==='palm'||c.id==='oak'||c.id==='pine'?1.7:c.id==='houses'?1.1:.7)}
  this.mound=moundFigure(this.kit,snow);batch(this.mound,new Set(),this.pool);this.mound.visible=false;s.add(this.mound)
  // ── Something to play with
  {const p=at(TOYS[isle.id]),toy=this.toy={at:p,step:0,when:-1e9} as IsleWorld['toy'];if(sandy){const c=toy.castle=castleFigure(this.kit);for(const x of c.steps)batch(x,new Set(),this.pool);this.put(c.g,p,0,.15);this.toyG=c.g}else if(snow){const i=icePond(this.kit,1.7);batch(i,new Set(),this.pool);this.put(i,p);this.toyG=i;toy.ice=true}else{const b=bouncerFigure(this.kit);toy.cap=b.cap;batch(b.cap,new Set(),this.pool);batch(b.g,new Set([b.cap]),this.pool);this.put(b.g,p);this.toyG=b.g}}
  // ── Trees and small things where nobody walks
  const taken:Spot[]=[this.toy.at,...Array.from({length:8},(_,i)=>({x:this.toy.at.x+Math.cos(i*.785)*1.2,z:this.toy.at.z+Math.sin(i*.785)*1.2})),lampAt,stall,keeper,...isle.curios.map(c=>at(c.at)),...isle.water.map(at)],clear=(p:Spot,r:number)=>taken.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>r),green=autumn?0xe0a03f:season==='spring'?0x8fbf58:0x9cbf4f
  const flowers:THREE.BufferGeometry[][]=[[],[],[]],stems:THREE.BufferGeometry[]=[],tufts:THREE.BufferGeometry[]=[];let trees=0;const most=sandy?9:snow?15:17
  for(let i=0;i<900&&trees<most;i++){const a=rnd()*Math.PI*2,d=Math.sqrt(rnd())*17,p={x:O.x+Math.cos(a)*d,z:O.z+Math.sin(a)*d*.95};if(past(land,p)>-.9||inside(p,land.ground)||!clear(p,1.9)||p.z>O.z+1.5&&Math.abs(p.x-O.x)<9)continue
   // Room to walk past, and nothing tall where it would hide the way
   if([[.9,0],[-.9,0],[0,.9],[0,-.7]].some(([x,z])=>inside({x:p.x+x,z:p.z+z},land.ground)))continue
   const k=.8+rnd()*.45,o=sandy?(trees%3===2?make.roundTree(k*.9,green,'plain').o:palmFigure(this.kit,k*1.15,(rnd()-.5)*1.6)):snow?make.pine(k,trees%5===4?(this.dark?1:.3):null):trees%4===3?make.pine(k*1.05,null):make.roundTree(k*1.12,trees%4===1?(autumn?0xcf6a45:0xb4cf62):green,'plain').o
   batch(o,new Set(),this.pool);this.put(o,p,high(p),rnd()*6);this.swaying.push({o,p:p.x*1.7+p.z});taken.push(p);trees++}
  for(let i=0,n=0;i<500&&n<(small?70:120);i++){const a=rnd()*Math.PI*2,d=Math.sqrt(rnd())*16,p={x:O.x+Math.cos(a)*d,z:O.z+Math.sin(a)*d};if(past(land,p)>-.7||!clear(p,.8)||sandy&&!high(p))continue;n++;const y=high(p)
   if(!snow&&i%4===0){stems.push(new THREE.CylinderGeometry(.022,.022,.26,5).translate(p.x,y+.13,p.z));for(let k=0;k<5;k++){const q=k/5*Math.PI*2;flowers[i%3].push(new THREE.SphereGeometry(.07,9,7).scale(1,.55,1).translate(p.x+Math.cos(q)*.08,y+.28,p.z+Math.sin(q)*.08))}}
   else if(snow){if(i%5===0){const m=this.mesh(new THREE.SphereGeometry(.35+rnd()*.3,14,8,0,Math.PI*2,0,Math.PI/2),0xfbfcff,{ink:.02});m.scale.y=.4;if(!inside(p,land.ground))this.put(m,p,y)}}
   else for(const lean of [-.5,-.15,.2,.55])tufts.push(blade(new THREE.Vector3(p.x+lean*.16,y,p.z),new THREE.Vector3(lean,1,.1),new THREE.Vector3(lean*.4,1,.5),.2+rnd()*.13,.03))}
  flowers.forEach((l,i)=>this.clump(l,sandy?[0xffb3c4,0xfff6e6,0xf7a57c][i]:[0xfffaf0,0xb9a4e0,0xffd972][i],.02));this.clump(stems,turf[0],false);this.clump(tufts,turf[0],.01)
  if(sandy){const lines:THREE.BufferGeometry[]=[],bits:THREE.BufferGeometry[][]=[[],[],[]],reeds:THREE.BufferGeometry[]=[];for(let i=0,n=0;i<600&&n<(small?90:130);i++){const a=rnd()*Math.PI*2,d=Math.sqrt(rnd())*15,p={x:O.x+Math.cos(a)*d,z:O.z+Math.sin(a)*d};if(past(land,p)>.9||high(p)||!clear(p,.7))continue;n++
   if(i%3)for(let k=0;k<2;k++)lines.push(new THREE.TorusGeometry(.42+rnd()*.3,.022,4,12,1.1).rotateZ(1.02).rotateX(-Math.PI/2).scale(1.3,.35,1).translate(p.x+k*.25,-.005,p.z+k*.2))
   else if(i%6)for(const l of [-.6,-.25,.1,.4,.7])reeds.push(blade(new THREE.Vector3(p.x+l*.14,0,p.z),new THREE.Vector3(l,1,.1),new THREE.Vector3(l*.4,1,.5),.34+rnd()*.16,.035))
   else{const l=bits[n%3];if(n%3===0)for(let k=0;k<5;k++){const q=k/5*Math.PI*2+a;l.push(new THREE.ConeGeometry(.07,.24,7).rotateX(Math.PI/2).scale(1,.5,1).translate(0,0,.12).rotateY(q).translate(p.x,.03,p.z))}else l.push(new THREE.SphereGeometry(.09+rnd()*.05,12,8).scale(1,.5,.85).translate(p.x,.03,p.z))}}
   this.clump(lines,0xe9c78d,false);this.clump(reeds,0xa9b85c,.012);bits.forEach((l,i)=>this.clump(l,[0xf2936a,0xfff1e4,0xf3b8c4][i],.016))}
  const stone=snow?0xbdb4b8:0xc3a083;for(let i=0;i<22;i++){const a=i/22*Math.PI*2+rnd()*.2,q=shore(land,sandy?2:1.35)[Math.floor((a/(Math.PI*2))*N)%N],r=.2+rnd()*.34;if(!clear(q,1.5)||a>1.2&&a<1.95)continue;const m=this.mesh(new THREE.IcosahedronGeometry(r,1),stone,{paint:'plaster',ink:.03});m.scale.y=.8;m.rotation.set(rnd()*3,rnd()*3,rnd()*3);this.put(m,q,-.32)}
  {const o=new THREE.Group(),b=boatFigure(this.kit);o.add(b);const a=Math.PI*.47,d=Math.hypot(...Object.values(shore(land,2.9)[Math.round(a/(Math.PI*2)*N)]).map((v,i)=>v-(i?O.z:O.x)) as [number,number]);batch(b,new Set(),this.pool);this.boat=o;this.put(o,{x:O.x+Math.cos(a)*d+1.2,z:O.z+Math.sin(a)*d},-.5,.9)}
  if(snow){const m=mountain(this.kit);this.put(m,{x:h.x-2.5,z:h.z-6},-.6)}
  // ── Who's here
  const add=(key:string,g:THREE.Group,p:Spot,more:Partial<Being>={})=>{const wings:THREE.Object3D[]=[],sways:THREE.Object3D[]=[];g.traverse(c=>{if(c.userData.wing)wings.push(c);if(c.userData.sway)sways.push(c)});const eyes=this.blinkers.flatMap(b=>b.eyes);batch(g,new Set([...wings,...sways,...eyes]),this.pool);for(const x of [...wings,...sways])batch(x,new Set(),this.pool);s.add(g);this.beings.set(key,{o:g,at:{...p},y:0,tall:g.userData.tall as number??1.2,p:this.beings.size*1.9,wings,sways,from:{...p},to:{...p},hop:-1e9,water:false,fly:false,mood:'calm',...more})}
  const was=this.inkW;this.inkW=.024;this.kono=this.buildKono(o.look,o.outfit,this.night);batch(this.kono.body,new Set([...this.blinkers.flatMap(b=>b.eyes),...this.kono.paws,...this.kono.feet,this.kono.cup]),this.pool)
  const kp=keeperFigure(isle.keeper.id,this.kit);kp.userData.tall=1.62;add('keeper',kp,keeper)
  for(const f of o.friends){const g=friendFigure(f.id,this.kit),w=new THREE.Group();g.scale.setScalar(1.12);w.add(g);w.userData.tall=(g.userData.tall as number??1.2)*1.12;add('friend-'+f.id,w,at(f.at))}
  for(const c of o.critters){const k=CRITTERS.find(x=>x.id===c.id)!;const cf=critterFigure(c.id,this.kit,this.night),holder=new THREE.Group(),big=/deer|flamingo|bat/.test(c.id)?1:1.22;cf.scale.multiplyScalar(big);holder.add(cf);holder.userData.tall=(cf.userData.tall as number??1)*big;add(c.id,holder,at(c.at),{water:!!k.water,fly:!!k.fly});if(k.water){const r=new THREE.Mesh(new THREE.RingGeometry(.5,.56,32).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7,depthWrite:false})));r.name='ripple';this.scene.add(r);this.ripples.push({o:r,key:c.id})}}
  this.inkW=was
  // ── In the air: seeds on the wind, leaves, snow, or fireflies once it's dark
  if(!o.still){const n=snow?170:26,fire=this.dark&&!snow,geo=snow?new THREE.IcosahedronGeometry(.045,0):fire?new THREE.IcosahedronGeometry(.05,1):new THREE.CircleGeometry(.075,6).scale(1,.55,1);this.air=new THREE.InstancedMesh(geo,bend(new THREE.MeshBasicMaterial({color:snow?0xffffff:fire?0xffef9a:sandy?0xfffaf0:autumn?0xdd7f3f:0xc8dc62,side:THREE.DoubleSide,transparent:true,opacity:.92,depthWrite:false})),n);this.air.frustumCulled=false;s.add(this.air)}
  // KONO's footprints in the sand and the snow, and what it kicks up
  if(sandy||snow){this.prints=new THREE.InstancedMesh(new THREE.CircleGeometry(.125,12).rotateX(-Math.PI/2).scale(.85,1,1.35),bend(new THREE.MeshBasicMaterial({color:snow?(this.night?0x8090c4:0xaebadf):this.night?0x8d8068:0xd9b684,transparent:true,opacity:.8,depthWrite:false})),40);this.prints.frustumCulled=false;this.prints.count=0;this.prints.renderOrder=1;s.add(this.prints)}
  const dust=snow?0xffffff:sandy?0xf3dcae:0xe6efb4
  this.gait.onStep=(foot,pace)=>{const {at,yaw}=this.kono,side=foot?1:-1,x=at.x+Math.cos(yaw)*side*.2,z=at.z-Math.sin(yaw)*side*.2;if(pace>.6&&foot&&!this.still)this.puff(new THREE.Vector3(x-Math.sin(yaw)*.2,.06,z-Math.cos(yaw)*.2),dust,-Math.sin(yaw)*.5,-Math.cos(yaw)*.5);if(this.prints){this.trail.push({x,y:.022,z,yaw,at:performance.now()});if(this.trail.length>40)this.trail.shift()}}
  {const bits=snow?new THREE.IcosahedronGeometry(.14,1).scale(1,.8,1):new THREE.CircleGeometry(.15,7).scale(1,.55,1);this.fallen=new THREE.InstancedMesh(bits,bend(new THREE.MeshToonMaterial({color:snow?0xffffff:sandy?0xd9e88a:autumn?0xf2a24a:0xf4e08a,side:THREE.DoubleSide,gradientMap:TOON})),48);this.fallen.frustumCulled=false;this.fallen.count=0;s.add(this.fallen)}
  // Join what never moves
  const keep=new Set<THREE.Object3D>([this.fallen,this.toyG,this.kono.group,this.lamp.g,this.mound,this.boat,this.halo,...this.swaying.map(w=>w.o),...[...this.curios.values()].map(c=>c.o),...[...this.beings.values()].map(b=>b.o),...this.ripples.map(r=>r.o),...(this.air?[this.air]:[]),...(this.prints?[this.prints]:[])]);batch(s,keep,this.pool,12)
  batch(this.lamp.g,new Set([this.lamp.cage]),this.pool);this.kono.at={...start};this.next={...start}
 }
 private boat:THREE.Object3D
 private ripples:{o:THREE.Mesh;key:string}[]=[]
 protected fit(a:number){this.camera.fov=a<.8?44:32}
 /** What there is to pick up now, and where KONO could dig (`dug`: how far down it has got). */
 lay(picks:{key:number;material:Material;at:Point}[],dig:{at:Point;dug:number}|null){
  for(const [k,g] of this.picks)if(!picks.some(p=>p.key===k)){this.scene.remove(g);this.picks.delete(k);this.sparkle(g.position)}
  for(const p of picks)if(!this.picks.has(p.key)){const g=pickFigure(this.kit,p.material);batch(g,new Set(),this.pool);this.put(g,world(p.at),0,p.key+p.at.x*9);this.picks.set(p.key,g)}
  this.mound.visible=!!dig;if(dig){const q=world(dig.at);this.mound.position.set(q.x,0,q.z);this.mound.scale.setScalar(1+dig.dug*.3)}
 }
 private sparkle(at:THREE.Vector3){if(!this.still)for(let i=0;i<7;i++)this.puff(at.clone().setY(at.y+.25),0xffe9a0,Math.sin(i*.9)*1.5,Math.cos(i*.9)*1.5)}
 light(on:boolean,/** Just now, with everyone watching */fresh=false){this.want=on?1:0;if(!fresh||this.still)this.lit=this.want}
 /** A sharp picture of the isle, KONO looking up at you. */
 photo(){
  const r=this.renderer,was=r.getPixelRatio(),k=this.kono.group.rotation,yaw=k.y;r.setPixelRatio(2);r.setSize(this.w,this.h,false);k.y=0;for(const e of this.blinkers[0].eyes)e.scale.y=e.userData.sy as number
  r.render(this.scene,this.camera);k.y=yaw;const el=r.domElement,c=document.createElement('canvas');c.width=el.width;c.height=el.height;c.getContext('2d')!.drawImage(el,0,0);r.setPixelRatio(was);r.setSize(this.w,this.h,false);return c
 }
 /** KONO hops on the spot. */
 hop(){const now=performance.now();if(now-this.hopAt>520)this.hopAt=now}
 /** One go on the isle's toy. Says how many that makes, and whether it's the one to cheer about. */
 play():{n:number;done:boolean}{
  const t=this.toy,now=performance.now();t.when=now;t.step++
  if(t.castle){if(t.step>3){t.step=0;this.hopAt=now;if(!this.still)for(let i=0;i<16;i++){const a=i*.393;this.puff(new THREE.Vector3(t.at.x+Math.cos(a)*.5,.4,t.at.z+Math.sin(a)*.5),0xf3dcae,Math.cos(a)*2,Math.sin(a)*2)}}else if(!this.still)for(let i=0;i<8;i++){const a=i*.785;this.puff(new THREE.Vector3(t.at.x+Math.cos(a)*.8,.2,t.at.z+Math.sin(a)*.8),0xf3dcae,Math.cos(a),Math.sin(a))}if(t.step===3)this.joy=this.cheer=now;return {n:t.step,done:t.step===3}}
  if(t.ice){this.skate=now;this.off=true;this.joy=now+2600;return {n:t.step,done:true}}
  const n=(t.step-1)%8;if(n===7)this.joy=now+500;return {n,done:n===7}
 }
 /** How far KONO is from something with a button. */
 away(kind:Parameters<IsleWorld['spot']>[0],key:string,q:Point){const b=kind==='being'?this.beings.get(key):undefined,p=b?.at??world(q),d=Math.hypot(p.x-this.kono.at.x,p.z-this.kono.at.z);return b?.water?d-3.4:kind==='toy'?d-.8:kind==='curio'||kind==='stall'?d-.6:d}
 /** Was that a tree? It gets a shake, and things come down. */
 rustle(x:number,y:number):boolean{
  let best:(typeof this.swaying)[number]|null=null,near=-1e9
  for(const w of this.swaying){const p=w.o.position,low=this.pin(p.x,p.y+.5,p.z),top=this.pin(p.x,p.y+3.1*w.o.scale.y,p.z),wide=(low.y-top.y)*.34;if(y<low.y&&y>top.y&&Math.abs(x-low.x)<wide&&p.z>near){near=p.z;best=w}}
  if(!best)return false
  best.shook=performance.now();const p=best.o.position,id=this.o.isle.id;if(!this.still)for(let i=0;i<14;i++){const a=i*2.4+Math.random(),d=.5+Math.random()*.9,soft=id==='snow';this.falling.push({x:p.x+Math.cos(a)*d,y:p.y+1.2+Math.random()*1.5,z:p.z+.75+Math.random()*.6,vx:Math.cos(a)*.7,vy:.7+Math.random()*.9,vz:Math.sin(a)*.4+.35,floor:p.y+.03,spin:a,drop:soft?9:2.2,at:performance.now()+i*22,landed:0})}if(this.falling.length>48)this.falling.splice(0,this.falling.length-48)
  return true
 }
 rejoice(){this.cheer=performance.now()}
 shake(id:string){const c=this.curios.get(id);if(c)c.shook=performance.now()}
 /** Where each animal has hopped to, and which of them has noticed. */
 mind(at:Record<string,Point>,watching:string|null,mood:Being['mood']){for(const [id,q] of Object.entries(at)){const b=this.beings.get(id);if(!b)continue;const p=world(q);if(p.x!==b.to.x||p.z!==b.to.z){b.from={...b.at};b.to=p;b.hop=performance.now()}b.mood=id===watching?mood:'calm'}}
 /** KONO is at `q`; the view is on `see` (or on KONO), with `pad` pixels at the bottom covered by a card. */
 follow(q:Point,see:Point|null,pad:number){const p=world(q);this.next=p;this.seeing=see?world(see):null;this.pad=pad}
 tapped(x:number,y:number):Point|null{const p=this.under(x,y);return p&&share(p)}
 private next:Spot={x:0,z:0}
 /** Where a thing's button goes: just over its head, or on it. */
 spot(kind:'being'|'pick'|'curio'|'lamp'|'stall'|'dig'|'kono'|'toy',key:string,q:Point):Pin&{size:number}{
  const b=kind==='being'?this.beings.get(key):undefined,p=b?b.at:kind==='kono'?this.kono.at:world(q),y=b?b.y+(b.water?.1:0):kind==='curio'?(this.curios.get(key)?.o.position.y??0)+(this.tops.get(key)??.7):0,tall=b?b.tall:kind==='kono'?1.15:kind==='lamp'?2.5:kind==='stall'?2:kind==='pick'?.45:kind==='dig'?.35:kind==='toy'?1.5:1.1
  const low=this.pin(p.x,y,p.z),high=this.pin(p.x,y+tall,p.z);return {...low,size:Math.max(14,low.y-high.y)}
 }
 protected move(now:number,dt:number){
  const {still}=this,k=this.kono,g=this.gait,t=now/1000,sliding=now-this.skate<4200&&!still,from=sliding?this.stood:k.at,dx=this.next.x-from.x,dz=this.next.z-from.z,far=Math.hypot(dx,dz);this.stood={...this.next}
  if(dt>0){const v=Math.min(4.2,far/dt)/(far||1),e=Math.min(1,dt*16);g.vx+=((far>.002?dx*v:0)-g.vx)*e;g.vz+=((far>.002?dz*v:0)-g.vz)*e;if(far<.002&&g.speed<.2)g.stop()}
  k.at={...this.next}
  // On the ice it goes round in a figure of eight; walking off ends that
  const slide=(now-this.skate)/4200;let gliding=false;if(slide<1&&!still){if(far>.004&&!this.off)this.skate=-1e9;else{gliding=true;this.off=false;const a=slide*Math.PI*4,q=Math.sin(slide*Math.PI),o=this.toy.at,x=o.x+Math.sin(a)*1.45*q,z=o.z+Math.sin(a*2)*.6*q,vx=x-this.slid.x,vz=z-this.slid.z;k.at={x,z};if(Math.hypot(vx,vz)>.002)k.yaw=slide>.42&&slide<.58?k.yaw+dt*15:Math.atan2(vx,vz);this.slid={x,z};if(Math.random()<dt*16)this.puff(new THREE.Vector3(x,.06,z),0xffffff,0,0)}}
  // Up on the big mushroom
  const cap=this.toy.cap,on=!!cap&&Math.hypot(k.at.x-this.toy.at.x,k.at.z-this.toy.at.z)<.75&&now-this.toy.when<5000,boing=(now-this.toy.when)/820;this.perch+=((on?.9:0)-this.perch)*(still?1:Math.min(1,dt*14));const air=on&&boing<1&&!still?Math.sin(boing*Math.PI)*1.75:0,up1=(now-this.hopAt)/460,skip=up1<1&&!still?Math.sin(up1*Math.PI)*.55:0
  if(cap)cap.scale.y=still||!on?1:1+Math.exp(-boing*5)*-.42*Math.cos(boing*17)
  if(this.toy.castle)this.toy.castle.steps.forEach((o,i)=>{const w=i<=this.toy.step?1:0;this.grown[i]+=(w-this.grown[i])*(still?1:Math.min(1,dt*(w?9:13)));const v=this.grown[i];o.visible=v>.02;o.scale.set(1,Math.max(.01,v*(w&&!still?1+Math.sin(v*Math.PI)*.18:1)),1)})
  if(far>.004&&!gliding)g.face(k,Math.atan2(dx,dz),dt,still)
  const glad=(now-this.cheer)/1000<1.1&&this.cheer>0;if(!far&&this.seeing){let q=Math.atan2(this.seeing.x-k.at.x,this.seeing.z-k.at.z)-k.yaw;q=Math.atan2(Math.sin(q),Math.cos(q));k.yaw+=q*Math.min(1,dt*3)}
  g.pose(k,{now,dt,still,calm:false,ground:this.perch,jump:air+skip+(glad&&!still?Math.abs(Math.sin((now-this.cheer)/350*Math.PI))*.36:0),glad:glad||air>.2||gliding,seated:false,holds:null,look:0} as Parameters<Gait['pose']>[1])
  // The camera, as on KONO's own island
  const slim=this.camera.aspect<.8,see=this.seeing??k.at,O=this.land.c,hold=(v:number,m:number)=>Math.max(-m,Math.min(m,v)),pull=this.seeing?0:1,want=new THREE.Vector3(see.x-pull*hold((see.x-O.x)*.18,slim?1.2:2.2),0,see.z-pull*hold((see.z-O.z)*.2,1.7)+pull*(slim?.4:.2))
  if(this.first||still)this.focus.copy(want);else this.focus.lerp(want,1-Math.pow(.02,dt));this.first=false
  const near=this.seeing?.8:1;this.zoom+=(near-this.zoom)*(still?1:Math.min(1,dt*2.4));this.camera.position.set(this.focus.x,(slim?15.5:11.5)*this.zoom,this.focus.z+(slim?16.5:14.5)*this.zoom);this.camera.lookAt(this.focus.x,.5,this.focus.z-(slim?3.6:1.6)*this.zoom*Math.max(0,1-(1-this.zoom)*5))
  this.lift+=(this.pad-this.lift)*(still?1:Math.min(1,dt*5));if(this.lift>1)this.camera.setViewOffset(this.w,this.h,0,Math.round(this.lift/2),this.w,this.h);else if(this.camera.view?.enabled)this.camera.clearViewOffset();this.camera.updateMatrixWorld()
  // The lantern
  this.lit+=(this.want-this.lit)*(still?1:Math.min(1,dt*.9));if(Math.abs(this.want-this.lit)<.004)this.lit=this.want;const flick=still?1:.93+Math.sin(t*7.3)*.03+Math.sin(t*3.1)*.04;this.lamp.glow.visible=this.lit>.02;this.lamp.glass.visible=!this.lamp.glow.visible;this.lamp.glow.scale.setScalar(Math.min(1,.3+this.lit*.7));this.lampLight.intensity=this.lit*(this.dark?9:3.2)*flick;this.halo.visible=this.lit>.02;this.halo.quaternion.copy(this.camera.quaternion);this.halo.scale.setScalar((this.lit*(this.dark?2.3:1.25)+(this.want>this.lit?Math.sin(this.lit*Math.PI)*1.6:0))*flick);this.lamp.cage.rotation.z=still?0:Math.sin(t*1.3)*.06
  if(this.want>this.lit&&!still&&Math.random()<dt*14)this.puff(new THREE.Vector3(this.lampAt.x+.75+(Math.random()-.5)*1.4,1.6+Math.random()*1.2,this.lampAt.z+.3),0xffe28a,(Math.random()-.5)*2,(Math.random()-.5)*2)
  // Everyone else
  for(const [key,b] of this.beings){
   const e=Math.min(1,(now-b.hop)/(b.water?900:520)),q=still?1:e,u=q*q*(3-2*q);b.at={x:b.from.x+(b.to.x-b.from.x)*u,z:b.from.z+(b.to.z-b.from.z)*u};if(q>=1)b.from={...b.to}
   b.y=b.water?-.68+(still?0:Math.sin(t*1.3+b.p)*.05):b.fly?1.05+(still?0:Math.sin(t*2.2+b.p)*.16):Math.sin(q*Math.PI)*.55*(q<1?1:0)
   const party=(now-this.joy)/1000;if(!still&&!b.water&&party>0&&party<2.4)b.y+=Math.abs(Math.sin(party*7+b.p))*.42*Math.min(1,(2.4-party)*2)
   const d=Math.hypot(k.at.x-b.at.x,k.at.z-b.at.z),toward=Math.atan2(k.at.x-b.at.x,k.at.z-b.at.z),aim=b.mood!=='calm'?toward:q<1&&!still?Math.atan2(b.to.x-b.from.x,b.to.z-b.from.z):d<4?Math.max(-.85,Math.min(.85,toward)):still?.35:Math.sin(t*.35+b.p)*.65;let r=aim-b.o.rotation.y;r=Math.atan2(Math.sin(r),Math.cos(r));b.o.rotation.y+=r*(still?1:Math.min(1,dt*(b.mood==='looking'?9:3)))
   const breath=still||b.mood==='looking'?0:Math.sin(t*2.3+b.p)*.022,up=b.mood==='calm'?1:1.07;b.o.scale.set((1-breath)*1,(1+breath)*up,1-breath);b.o.position.set(b.at.x,b.y,b.at.z);b.o.rotation.z=b.water&&!still?Math.sin(t*1.1+b.p)*.05:0
   if(!still){for(const w of b.wings)w.rotation.z=(w.userData.wing as number)*(b.fly?Math.sin(t*(key==='bat'?13:17)+b.p)*.75:.08+Math.max(0,Math.sin(t*.8+b.p)-.9)*9*Math.sin(t*22));for(const w of b.sways)w.rotation.y=Math.sin(t*(b.mood==='ears'?7:2.4)+b.p)*.3}
  }
  for(const r of this.ripples){const b=this.beings.get(r.key)!,q=still?.4:(t*.45+b.p)%1;r.o.position.set(b.at.x,-.5,b.at.z);r.o.scale.setScalar(.8+q*1.1);(r.o.material as THREE.MeshBasicMaterial).opacity=.75*(1-q)}
  for(const [,p] of this.picks)if(!still)p.position.y=Math.max(0,Math.sin(t*2+p.position.x*3))*.06
  for(const c of this.curios.values()){const e=(now-c.shook)/600;c.o.rotation.z=c.shook&&e<1&&!still?Math.sin(e*Math.PI*6)*.06*(1-e):0}
  if(!still)for(const w of this.swaying){const e=(now-(w.shook??-1e9))/900;w.o.rotation.z=Math.sin(t*.9+w.p)*.022+Math.sin(t*2.3+w.p*2)*.008+(e<1?Math.sin(e*Math.PI*7)*.085*(1-e):0);w.o.rotation.x=Math.sin(t*1.1+w.p)*.012}
  if(this.prints&&(this.trail.length||this.prints.count)){this.trail=this.trail.filter(f=>now-f.at<9000);this.prints.count=this.trail.length;this.trail.forEach((f,i)=>{const o=this.mould;o.position.set(f.x,f.y,f.z);o.rotation.set(0,f.yaw,0);o.scale.setScalar(Math.min(1,(9000-(now-f.at))/1600));o.updateMatrix();this.prints.setMatrixAt(i,o.matrix)});this.prints.instanceMatrix.needsUpdate=true}
  if(this.falling.length||this.fallen.count){this.falling=this.falling.filter(f=>!f.landed||now-f.landed<1500);this.fallen.count=this.falling.length;this.falling.forEach((f,i)=>{const o=this.mould,leaf=f.drop<5;if(now>f.at&&!f.landed){f.vy=Math.max(leaf?-1.5:-9,f.vy-f.drop*dt);f.y+=f.vy*dt;f.x+=(f.vx*(leaf?.5:1)+(leaf?Math.sin(t*4+f.spin)*.9:0))*dt;f.z+=f.vz*dt;if(f.y<=f.floor){f.y=f.floor;f.landed=now;if(!leaf)this.puff(new THREE.Vector3(f.x,f.floor+.1,f.z),0xffffff,f.vx,f.vz)}}o.position.set(f.x,f.y,f.z);if(f.landed)o.rotation.set(leaf?-Math.PI/2+.12:0,0,f.spin);else o.rotation.set(leaf?Math.sin(t*5+f.spin)*1.1-.6:t*3,t*2+f.spin,f.spin);o.scale.setScalar(now<f.at?.001:f.landed?Math.max(.001,1-Math.max(0,now-f.landed-700)/800):1);o.updateMatrix();this.fallen.setMatrixAt(i,o.matrix)});this.fallen.instanceMatrix.needsUpdate=true}
  this.boat.position.y=-.5+(still?0:Math.sin(t*1.1)*.05);this.boat.rotation.z=still?0:Math.sin(t*.8)*.04
  if(this.air){const n=this.air.count,snow=this.o.isle.id==='snow',fire=this.dark&&!snow,m=this.mould;for(let i=0;i<n;i++){const a=i*2.399,b=(i*.618)%1,span=snow?30:22,fall=fire?.8+Math.sin(t*.9+i)*.6+b*1.6:snow?9-((t*(1+b*.5)+b*9)%9):5-((t*(.35+b*.3)+b*5)%5);m.position.set(this.focus.x+((Math.cos(a)*.5+.5+(fire?Math.sin(t*.3+i)*.03:t*(snow?.012:.03)+b))%1-.5)*span,fall,this.focus.z-3+(((Math.sin(a*1.7)*.5+.5)*3.1+b)%1-.5)*span*.8);m.rotation.set(t*(1+b)+i,t*.8+i,0);m.scale.setScalar(fire?.7+Math.max(0,Math.sin(t*2.4+i*1.7))*.8:.8+b*.6);m.updateMatrix();this.air.setMatrixAt(i,m.matrix)}this.air.instanceMatrix.needsUpdate=true}
 }
 private zoom=1
 private trail:{x:number;y:number;z:number;yaw:number;at:number}[]=[]
 private prints!:THREE.InstancedMesh
 private lift=0
}

export function boatFigure(kit:Studio['kit']){
 const g=new THREE.Group(),put=(geo:THREE.BufferGeometry,c:number,p:[number,number,number],o:Parameters<typeof kit.mesh>[2]={},s?:[number,number,number])=>{const m=kit.mesh(geo,c,{ink:.024,...o});m.position.set(...p);if(s)m.scale.set(...s);g.add(m);return m}
 put(new THREE.SphereGeometry(.62,22,12,0,Math.PI*2,Math.PI/2,Math.PI/2),0xc0744a,[0,.3,0],{paint:'wood',ink:.03},[.72,.72,1.45]);put(new THREE.CylinderGeometry(.6,.6,.04,26),0xe7b87c,[0,.27,0],{paint:'wood',ink:false},[.7,1,1.42]);put(new THREE.TorusGeometry(.62,.045,8,30).rotateX(Math.PI/2),0xfff1da,[0,.31,0],{ink:.02},[.72,1,1.45]);put(new THREE.CylinderGeometry(.035,.045,2,8),0xa8703c,[0,1.25,-.2],{paint:'wood',ink:.018})
 const sail=(pts:[number,number][],c:number)=>{const s=new THREE.Shape();s.moveTo(...pts[0]);s.quadraticCurveTo(...pts[1],...pts[2]);s.lineTo(...pts[3]);s.closePath();put(new THREE.ExtrudeGeometry(s,{depth:.03,bevelEnabled:false,curveSegments:10}).rotateY(Math.PI/2),c,[0,0,-.2],{ink:.022})}
 sail([[.06,.62],[1,.8],[.08,2.15],[.06,2.15]],0xfff6e4);sail([[-.06,1],[-.62,1.15],[-.05,2.05],[-.06,2.05]],0xf2a35c);return g
}
function mountain(kit:Studio['kit']){
 const g=new THREE.Group();for(const [x,z,r,h] of [[0,0,4.1,5.9],[3.4,.8,2.8,3.9],[-3.2,.6,2.6,3.4]] as const){
  // Rounded shoulders instead of a plain cone, with the snow coming down in tongues
  const pts=(from:number,out:number)=>Array.from({length:9},(_,i)=>{const t=from+(1-from)*i/8;return new THREE.Vector2(Math.max(.01,r*Math.pow(1-t,.82)*(1-.16*Math.sin(t*Math.PI))+(t<1?out:0)),h*t)}),rough=(geo:THREE.BufferGeometry,tongue:number)=>{const p=geo.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),y=p.getY(i),q=1+(.07*Math.sin(a*3+x)+.05*Math.sin(a*5+x*2))*(1-y/h);p.setX(i,p.getX(i)*q);p.setZ(i,p.getZ(i)*q);if(tongue&&y<h*tongue+.01)p.setY(i,y-h*.1*(1+Math.sin(a*6+x)))}geo.computeVertexNormals();return geo}
  const m=kit.mesh(rough(new THREE.LatheGeometry(pts(0,0),30),0),0xb7a9b8,{paint:'stone',ink:.05});m.position.set(x,0,z);g.add(m);const c=kit.mesh(rough(new THREE.LatheGeometry(pts(.5,.1),30),.5),0xfbfcff,{ink:.035});c.position.set(x,.05,z);g.add(c)}return g
}

// ── The chart ───────────────────────────────────────────────────────────────────────────
type Port='home'|IsleId
const WIDEST:Record<Port,Spot>={home:{x:-1.2,z:3.4},beach:{x:-9,z:-1.8},forest:{x:-.6,z:-7.8},snow:{x:7.6,z:-3.7}},TALL:Record<Port,Spot>={home:{x:.5,z:4.4},beach:{x:-3.5,z:-1.6},forest:{x:3.4,z:-6.4},snow:{x:-2.6,z:-12.2}},REACH:Record<Port,number>={home:3.5,beach:2.7,forest:2.8,snow:3}
/** Fog is a low heap: highest in the middle */
const PUFF=(k:number,d:number)=>Math.max(.35,1.75-d*.42)+(k%3)*.16
export class SeaChart extends Scene3D{
 private at:Record<Port,Spot>
 private isles=new Map<Port,THREE.Group>()
 private lamps=new Map<IsleId,{lamp:ReturnType<typeof lanternFigure>;halo:THREE.Mesh}>()
 private fog=new Map<IsleId,{o:THREE.Group;gone:number}>()
 private boat=new THREE.Group()
 private tall:boolean
 private from:Spot
 private to:Spot
 private set=0
 private sway:THREE.Object3D[]=[]
 private clouds:THREE.Group[]=[]
 constructor(canvas:HTMLCanvasElement,light:Light,still:boolean,look:string|null,outfit:string|null,tall:boolean){
  super(canvas,light,still);this.tall=tall;this.at=tall?TALL:WIDEST
  const s=this.scene,radial=(k:Port)=>Array.from({length:N},(_,i)=>{const a=i/N*Math.PI*2,q=k.length;return REACH[k]*(1+.07*Math.sin(3*a+q)+.045*Math.sin(5*a+q*2))}),lands=(['home',...ISLES.map(i=>i.id)] as Port[]).map(k=>({k,c:this.at[k],r:radial(k)}))
  this.water=this.sea(lands.map(l=>({c:l.c,r:l.r.map(v=>v+.75)}))).material as THREE.ShaderMaterial
  for(const l of lands){const g=new THREE.Group();s.add(g);this.isles.set(l.k,g);this.build(l.k,g,l.r);g.position.set(l.c.x,0,l.c.z);batch(g,new Set(this.sway),this.pool)}
  for(const w of this.sway)batch(w,new Set(),this.pool)
  for(const i of ISLES){const lamp=lanternFigure(this.kit,i.id==='snow'),p=this.at[i.id];lamp.g.scale.setScalar(.85);this.put(lamp.g,{x:p.x+.2,z:p.z+REACH[i.id]*.42},0,-.2);const halo=haloFigure();halo.position.set(p.x+.75,1.42,p.z+REACH[i.id]*.42+.1);halo.visible=false;s.add(halo);this.lamps.set(i.id,{lamp,halo})
   // Fog: a heap of soft puffs that slides off once the isle before it is lit
   const f=new THREE.Group(),m=bend(new THREE.MeshToonMaterial({color:this.night?0xdfe4ff:this.dark?0xfdeef2:0xfbfdff,gradientMap:TOON}));for(let k=0;k<17;k++){const a=k*2.4,d=Math.sqrt(k/17)*REACH[i.id]*1.12,b=new THREE.Mesh(new THREE.IcosahedronGeometry(1+(k*7%5)*.13,3),m);b.scale.y=.7;b.position.set(Math.cos(a)*d,PUFF(k,d),Math.sin(a)*d);f.add(b)}f.position.set(p.x,0,p.z);f.visible=false;s.add(f);this.fog.set(i.id,{o:f,gone:0})}
  const b=boatFigure(this.kit);batch(b,new Set(),this.pool);this.boat.add(b);const was=this.inkW;this.inkW=.024;const k=this.buildKono(look,outfit,this.night);batch(k.body,new Set([...this.blinkers.flatMap(q=>q.eyes),...k.paws,...k.feet,k.cup]),this.pool);k.group.removeFromParent();k.group.position.set(0,.24,.42);k.group.rotation.y=-.75;k.group.scale.setScalar(.7);k.cup.visible=false;this.boat.add(k.group);this.inkW=was;this.boat.scale.setScalar(tall?1.5:1.35);s.add(this.boat);this.from=this.to=this.port('home')
  const cm=bend(new THREE.MeshToonMaterial({color:this.night?0x8c98cc:0xffffff,gradientMap:TOON}));for(let i=0;i<(tall?4:6);i++){const c=new THREE.Group();for(const [x,y,r] of [[0,0,.8],[.85,-.1,.6],[-.85,-.12,.58],[.3,.35,.55]] as const){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,3),cm);m.position.set(x,y,0);m.scale.y=.75;c.add(m)}s.add(c);this.clouds.push(c)}
 }
 private port(k:Port):Spot{const p=this.at[k],r=REACH[k]+1.35,a=k==='home'?2.5:k==='beach'?.1:k==='forest'||!this.tall?2.7:.4;return {x:p.x+Math.cos(a)*r,z:p.z+Math.sin(a)*r}}
 private build(k:Port,g:THREE.Group,r:number[]){
  const snow=k==='snow',sandy=k==='beach',rnd=dice(k.length*77+3),turf=k==='forest'?[0x6f9f50,0x94c062,0xbdd97c]:[0x86a84a,0xa9c65c,0xc9da74],grass=bend(new THREE.MeshToonMaterial({map:ground(12,snow?'winter':k==='forest'?'spring':'summer',k==='home'?[[[-.1,3.2],[0,1.2],[-.1,-.4]],[[0,.9],[1.5,.2]]]:[],true),gradientMap:TOON}))
  const make=scenery({kit:this.kit,scene:g,winter:snow,small:true,rnd,turf,grass}),land={c:{x:0,z:0},r},wall=this.soft(snow?0xc2a596:0xd2a176,{paint:'stone'}),sand=this.soft(snow?0xefe9e4:0xf6dfae,{paint:'plaster'}),add=(o:THREE.Object3D,x:number,z:number,y=0,turn=0,size=1)=>{o.position.set(x,y,z);o.rotation.y=turn;o.scale.multiplyScalar(size);g.add(o);return o}
  make.slab(shore(land,.55),.45,-.42,sand,sand,.3,land.c,6,2);make.slab(shore(land,0),sandy?.9:1.3,0,sandy?sand:grass,sandy?sand:wall,.3,land.c,5,1.5);if(!sandy)make.spill(shore(land,0),land.c,.3,0,.2)
  const hill=(x:number,z:number,rx:number,rz:number,h:number)=>{const o=Array.from({length:36},(_,i)=>({x:x+Math.cos(i/36*Math.PI*2)*rx,z:z+Math.sin(i/36*Math.PI*2)*rz}));make.slab(o,h*.8,h,grass,wall,.2,{x,z},4,1.4);make.spill(o,{x,z},.2,h,.2)},tree=(o:THREE.Object3D,x:number,z:number,y=0)=>{add(o,x,z,y,rnd()*6);this.sway.push(o)}
  if(k==='home'){hill(-.1,-1.6,2,.95,.55);add(museumFigure(this.kit,this.dark,false),-1,-1.55,.55,0,.42);const hut=hutFigure(this.kit,{wall:0xf7e3c4,roof:0xe0ae58,snow:false,glow:this.dark?1:0});add(hut,1.65,-.35,0,-.35,.62);const pond=this.mesh(new THREE.CylinderGeometry(.6,.6,.04,26),this.night?0x3b6796:0x6fb8d6,{ink:.02,shadow:false});add(pond,1.5,1.6,.02);tree(make.pine(.5,null),.3,-1.9,.55);tree(make.roundTree(.55,0x9cbf4f).o,-2.2,.2);tree(make.roundTree(.5,0xf4a9b8,'peach').o,2.5,.9);tree(make.roundTree(.5,0xf4a9b8,'peach').o,1.1,-2,.55);tree(make.roundTree(.6,0x9cbf4f).o,-1.8,1.7);const bed=this.mesh(new THREE.BoxGeometry(1,.1,.6),0x9a6b46,{ink:.018});add(bed,-.9,1.9,.04);for(let i=0;i<10;i++){const m=this.mesh(new THREE.SphereGeometry(.085,10,8),i%5===2?0xf2933c:0x86b84f,{ink:.014});add(m,-1.28+(i%5)*.19,1.77+(i>4?.27:0),.13)};const l=lighthouseFigure(this.kit,this.dark,false);add(l,3.1,2.5,-.1,0,.42)}
  else if(sandy){hill(-.6,-1.35,1.55,.8,.5);const lagoon=this.mesh(new THREE.CylinderGeometry(1,1,.03,30),this.night?0x35679a:0x8fdce0,{ink:.02,shadow:false});lagoon.scale.set(1.05,1,.7);add(lagoon,-.55,.75,.02);for(const [x,z,q,l,y] of [[-1.7,-.6,.62,-.6,0],[1.5,-.75,.7,.8,0],[-.5,-1.4,.72,.4,.5],[1.75,.6,.5,.5,0]] as const)tree(palmFigure(this.kit,q,l),x,z,y);tree(make.roundTree(.45,0x9cbf4f,'plain').o,.35,-1.5,.5);const j=new THREE.Group();for(let i=0;i<5;i++){const p=this.mesh(new THREE.BoxGeometry(.62,.07,.2),i%2?0xd9a877:0xcf9c6c,{paint:'wood',ink:.016});p.position.z=i*.24;j.add(p)}add(j,1.1,2,-.12,.5)}
  else if(k==='forest'){hill(.1,-1.3,1.8,.85,.5);for(let i=0,n=0;i<40&&n<17;i++){const a=i*2.4,d=.55+Math.sqrt(i/24)*1.75,x=Math.cos(a)*d,z=Math.sin(a)*d;if(d>2.35||z>1.3&&Math.abs(x)<.9||Math.hypot(x-.2,z-1.2)<.9)continue;tree(n%3===2?make.pine(.42+rnd()*.12,null):make.roundTree(.46+rnd()*.16,n%3?0x8fbf58:0xb4cf62,'plain').o,x,z,z<-.8&&z>-1.8&&Math.abs(x)<1.5?.5:0);n++}}
  else{const m=mountain(this.kit);add(m,-.2,-1.25,0,0,.42);for(const [x,z,t] of [[-1.35,.7,.3],[.9,.55,-.3]] as const)add(hutFigure(this.kit,{wall:0xf1dcc0,roof:0xe0ae58,snow:true,glow:this.dark?1:.35}),x,z,0,t,.5);for(const [x,z,q] of [[-2.2,-.4,.5],[2,-.5,.52],[2.1,.9,.42],[-2,1.7,.44],[1.5,1.8,.4],[-.3,.35,.36]] as const)tree(make.pine(q,null),x,z)}
 }
 protected fit(a:number){this.camera.fov=a<.8?46:this.w<1000?a>1.4?39:42:34}
 /** Which isles are open and which are lit. The first time it's told, that's how things are; after that, fog slides off. */
 know(open:Set<IsleId>,lit:Set<IsleId>){for(const [id,f] of this.fog){const on=!open.has(id);if(this.told&&!on&&f.o.visible&&!f.gone)f.gone=performance.now();else if(!f.gone)f.o.visible=on}for(const [id,l] of this.lamps){l.lamp.glow.visible=l.halo.visible=lit.has(id);l.lamp.glass.visible=!lit.has(id);l.lamp.g.visible=open.has(id)}this.told=true}
 private told=false
 /** Off to an isle (`ms` 0: it's there already). */
 sail(to:Port,ms:number){this.from={x:this.boat.position.x,z:this.boat.position.z};this.to=this.port(to);this.set=performance.now();this.ms=ms;if(!ms)this.from=this.to}
 private ms=0
 where(k:Port):Pin&{size:number}{const p=this.at[k],c=this.pin(p.x,.4,p.z),e=this.pin(p.x+REACH[k],.4,p.z);return {...c,size:Math.max(60,(e.x-c.x)*2)}}
 foot(k:Port):Pin{const p=this.at[k];return this.pin(p.x,-.4,p.z+REACH[k]+.9)}
 protected move(now:number,dt:number){
  const t=this.still?0:now/1000,slim=this.tall;this.focus.set(0,0,slim?-1.6:-.6);this.camera.position.set(0,slim?30:20.5,slim?22:21);this.camera.lookAt(0,0,slim?-3.6:-.9);if(slim)this.camera.setViewOffset(this.w,this.h,0,Math.round(this.h*.2),this.w,this.h);else if(this.w<1000)this.camera.setViewOffset(this.w,this.h,this.w>this.h*1.4?180:0,this.w>this.h*1.4?0:Math.round(this.h*.12),this.w,this.h);this.camera.updateMatrixWorld()
  const e=this.ms?Math.min(1,(now-this.set)/this.ms):1,u=e*e*(3-2*e),dx=this.to.x-this.from.x,dz=this.to.z-this.from.z,bow=Math.sin(u*Math.PI)*.9,l=Math.hypot(dx,dz)||1;this.boat.position.set(this.from.x+dx*u-dz/l*bow,-.52+Math.sin(t*1.5)*.05,this.from.z+dz*u+dx/l*bow);const want=e<1?Math.atan2(dx,dz):1.15;let r=want-this.boat.rotation.y;r=Math.atan2(Math.sin(r),Math.cos(r));this.boat.rotation.y+=r*(this.still?1:Math.min(1,dt*2.6));this.boat.rotation.z=Math.sin(t*1.1)*.05
  if(e<1&&!this.still&&Math.random()<dt*20)this.puff(new THREE.Vector3(this.boat.position.x,-.4,this.boat.position.z),0xffffff,-dx/l*.8,-dz/l*.8)
  for(const [i,w] of this.sway.entries())w.rotation.z=Math.sin(t*.9+i)*.03
  for(const f of this.fog.values()){if(f.gone){const q=(now-f.gone)/2400;if(q>=1||this.still){f.o.visible=false;f.gone=0;continue}f.o.position.x+=dt*(2+q*6);f.o.scale.setScalar(1-q*.6)}for(const [i,c] of f.o.children.entries())c.position.y=PUFF(i,Math.hypot(c.position.x,c.position.z))+Math.sin(t*.6+i)*.1}
  for(const l of this.lamps.values())if(l.halo.visible){l.halo.quaternion.copy(this.camera.quaternion);l.halo.scale.setScalar((this.dark?1.35:.9)*(1+Math.sin(t*2)*.04))}
  this.clouds.forEach((c,i)=>{const w=slim?22:42;c.position.set(((i*.37+t*.006)%1-.5)*w,3+(i%3)*.4,slim?-19+i*2-(i%2)*2:-15-(i%2)*3)})
 }
}
let glow:THREE.CanvasTexture|null=null
const glowMap=()=>{if(!glow){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!,r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,224,150,.95)');r.addColorStop(.35,'rgba(255,190,90,.45)');r.addColorStop(1,'rgba(255,170,70,0)');g.fillStyle=r;g.fillRect(0,0,128,128);glow=new THREE.CanvasTexture(c);glow.colorSpace=THREE.SRGBColorSpace}return glow}
const haloFigure=()=>new THREE.Mesh(new THREE.CircleGeometry(1.5,30),bend(new THREE.MeshBasicMaterial({map:glowMap(),transparent:true,opacity:.85,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending})))
