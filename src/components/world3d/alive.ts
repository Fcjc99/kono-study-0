import * as THREE from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {Kit} from './friends'
import {bendUniform,TOON,type Vec} from './studio'

/** What makes the island feel alive: grass and flowers that lean in the wind and part round whoever walks through
 * them, a ball that really rolls and bounces, and small birds that hop about and take off when KONO runs at them. */
const FEET=8
/** Seconds, and how strong the wind is (0 to 1); and where feet (and the ball) are pressing things aside. */
const uTime={value:0},uGust={value:0},uFeet={value:Array.from({length:FEET},()=>new THREE.Vector3(0,-99,0))}
/** Wind comes in slow gusts, the same for everything on the island. */
export const gustAt=(t:number)=>.35+.4*(.5+.5*Math.sin(t*.37)*Math.sin(t*.21+1))+.25*Math.max(0,Math.sin(t*.9))*Math.max(0,Math.sin(t*.13))
export function blow(now:number,strength:number,feet:{x:number;z:number;r:number}[]){
 uTime.value=(now/1000)%2000;uGust.value=strength*gustAt(now/1000)
 for(let i=0;i<FEET;i++){const f=feet[i];if(f)uFeet.value[i].set(f.x,f.z,f.r);else uFeet.value[i].set(0,-99,0)}
}
/** `tip` is how far up its stem each point is: the root stays put. */
const SWAY=`
 vec4 wp=modelMatrix*vec4(transformed,1.0);
 float push=0.0;vec2 away=vec2(0.0);
 for(int i=0;i<${FEET};i++){vec2 d=wp.xz-uFeet[i].xy;float q=length(d)+.001,k=1.0-smoothstep(uFeet[i].z*.35,uFeet[i].z,q);k*=step(.01,uFeet[i].z);away+=d/q*k;push=max(push,k);}
 float w=sin(uTime*1.9+wp.x*.8+wp.z*.55)+.45*sin(uTime*4.3+wp.x*2.1-wp.z*1.3);
 wp.xz+=(vec2(.85,.32)*(w*.6+.55)*uGust*.36*(1.0-push)+away*.5)*tip;
 wp.y-=(push*.45+abs(w)*uGust*.03)*tip;`
const HEAD=`uniform vec3 uBend;uniform float uTime;uniform float uGust;uniform vec3 uFeet[${FEET}];attribute float tip;\n`
const CURVE=`float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;wp.y-=(dz*dz+dx*dx)*uBend.z;`
/** Plants in one piece: every part in its own colour, rooted at `floor`. Two draws, whatever grows there. */
export function meadow(parts:{geo:THREE.BufferGeometry;color:number;ink:number}[],floor:(p:Vec)=>number):THREE.Group{
 const g=new THREE.Group();if(!parts.length)return g
 const ready=parts.map(({geo,color,ink})=>{
  const f=geo.index?geo.toNonIndexed():geo;f.deleteAttribute('uv');const n=f.attributes.position.count,c=new THREE.Color(color),col=new Float32Array(n*3),pen=new Float32Array(n).fill(ink),tip=new Float32Array(n),pos=f.attributes.position
  // Everything in one part leans by how high it is above the ground under its middle
  f.computeBoundingSphere();const base=floor({x:f.boundingSphere!.center.x,z:f.boundingSphere!.center.z})
  for(let i=0;i<n;i++){c.toArray(col,i*3);tip[i]=Math.max(0,pos.getY(i)-base-.02)}
  f.setAttribute('color',new THREE.BufferAttribute(col,3));f.setAttribute('pen',new THREE.BufferAttribute(pen,1));f.setAttribute('tip',new THREE.BufferAttribute(tip,1));return f
 }),geo=mergeGeometries(ready);for(const p of ready)p.dispose();for(const p of parts)p.geo.dispose()
 const uniforms=(s:{uniforms:Record<string,THREE.IUniform>})=>{s.uniforms.uBend=bendUniform;s.uniforms.uTime=uTime;s.uniforms.uGust=uGust;s.uniforms.uFeet=uFeet}
 const paint=new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true,gradientMap:TOON});paint.customProgramCacheKey=()=>'meadow'
 paint.onBeforeCompile=s=>{uniforms(s);s.vertexShader=HEAD+s.vertexShader.replace('#include <project_vertex>',SWAY+CURVE+'vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;')}
 const line=new THREE.MeshBasicMaterial({color:0x7a4a30,side:THREE.BackSide});line.customProgramCacheKey=()=>'meadow-ink'
 line.onBeforeCompile=s=>{uniforms(s);s.vertexShader=HEAD+'attribute float pen;\n'+s.vertexShader.replace('#include <project_vertex>',SWAY+'wp.xyz+=normalize(mat3(modelMatrix)*normal)*pen;'+CURVE+'vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;')}
 for(const m of [paint,line]){const o=new THREE.Mesh(geo,m);o.receiveShadow=m===paint;o.frustumCulled=false;g.add(o)}
 return g
}

type Place={/** The ground (or the sea) under a spot */floor:(p:Vec)=>number;solid:(p:Vec,r:number)=>{x:number;z:number;d:number}|null;sea:(p:Vec)=>boolean}
/** A striped beach ball: gravity, bounce, roll and friction. Anyone who walks into it kicks it. */
export class Ball{
 o=new THREE.Group()
 at=new THREE.Vector3()
 v=new THREE.Vector3()
 r=.34
 /** How hard it last hit something (0 when it hasn't just now) */
 thump=0
 private spin=new THREE.Quaternion()
 private last=new Map<string,number>()
 constructor(kit:Kit,x:number,z:number,y:number){
  const cols=[0xf0605a,0xfff8ea,0x5b8fe0,0xfff8ea,0xffd152,0xfff8ea]
  cols.forEach((c,i)=>{const m=kit.mesh(new THREE.SphereGeometry(this.r,7,18,i*Math.PI/3,Math.PI/3),c,{ink:.02});this.o.add(m)})
  for(const s of [-1,1]){const cap=kit.mesh(new THREE.SphereGeometry(.09,12,8),0xfff8ea,{ink:.012,shadow:false});cap.scale.y=.35;cap.position.y=s*this.r*.97;this.o.add(cap)}
  this.at.set(x,y+this.r,z)
 }
 /** Someone at `p`, moving at `vx`,`vz`, may have run into it. Says so if they gave it a proper kick. */
 kick(id:string,p:Vec,y:number,vx:number,vz:number,now:number,reach=.5):boolean{
  const dx=this.at.x-p.x,dz=this.at.z-p.z,d=Math.hypot(dx,dz)||.01,min=reach+this.r;if(d>min||this.at.y-this.r>y+1.1)return false
  const nx=dx/d,nz=dz/d,into=vx*nx+vz*nz-(this.v.x*nx+this.v.z*nz);this.at.x=p.x+nx*min;this.at.z=p.z+nz*min
  if(into>0){this.v.x+=nx*into*1.55;this.v.z+=nz*into*1.55;if(into>1&&now-(this.last.get(id)??-1e9)>260){this.v.y=Math.max(this.v.y,Math.min(4.6,1+into*.8));this.last.set(id,now);return true}}
  return false
 }
 step(dt:number,w:Place,now:number){
  this.thump=0
  const n=Math.max(1,Math.ceil(dt/.012)),h=dt/n
  for(let i=0;i<n;i++){
   this.v.y-=13*h;const x=this.at.x+this.v.x*h,z=this.at.z+this.v.z*h,wet=w.sea({x,z}),ground=w.floor({x,z}),here=w.floor(this.at)
   // A bank too steep to roll up sends it back
   if(!wet&&ground-here>.28&&this.at.y-this.r<ground-.05){this.thump=Math.max(this.thump,this.v.length());const e=.08,gx=w.floor({x:x+e,z})-w.floor({x:x-e,z}),gz=w.floor({x,z:z+e})-w.floor({x,z:z-e}),q=Math.hypot(gx,gz)||1,dot=(this.v.x*gx+this.v.z*gz)/q;if(dot>0){this.v.x-=1.6*dot*gx/q;this.v.z-=1.6*dot*gz/q}else{this.v.x*=-.6;this.v.z*=-.6}}
   else{this.at.x=x;this.at.z=z}
   const hit=this.at.y<2.2?w.solid(this.at,this.r):null
   if(hit){const dot=this.v.x*hit.x+this.v.z*hit.z;this.at.x+=hit.x*hit.d;this.at.z+=hit.z*hit.d;if(dot<0){this.thump=Math.max(this.thump,-dot);this.v.x-=1.65*dot*hit.x;this.v.z-=1.65*dot*hit.z}}
   this.at.y+=this.v.y*h
   if(w.sea(this.at)){
    // Afloat: it bobs, and the waves bring it back to the beach
    const top=-.42+this.r*.75+Math.sin(now/520+this.at.x)*.04;this.v.y+=(top-this.at.y)*60*h;this.v.y*=Math.exp(-6*h);const q=Math.hypot(this.at.x,this.at.z)||1,k=Math.exp(-1.6*h);this.v.x=this.v.x*k-this.at.x/q*2.4*h;this.v.z=this.v.z*k-this.at.z/q*2.4*h
   }else{
    const f=w.floor(this.at)+this.r
    if(this.at.y<f){const fast=-this.v.y;this.at.y=f;if(fast>.9){this.v.y=fast*.6;this.thump=Math.max(this.thump,fast*.7)}else this.v.y=0;const k=Math.exp(-.85*h);this.v.x*=k;this.v.z*=k;if(Math.hypot(this.v.x,this.v.z)<.06&&this.v.y===0)this.v.x=this.v.z=0}
   }
   const s=Math.hypot(this.v.x,this.v.z);if(s>.01){this.spin.setFromAxisAngle(new THREE.Vector3(this.v.z/s,0,-this.v.x/s),s*h/this.r);this.o.quaternion.premultiply(this.spin)}
  }
  this.o.position.copy(this.at)
 }
}

type Bird={o:THREE.Group;at:Vec;y:number;to:Vec;next:number;hop:number;from:Vec;fly:number;dir:number;p:number}
/** Three small birds, pecking about in the grass. */
export class Birds{
 all:Bird[]=[]
 private spot:()=>Vec|null
 private floor:(p:Vec)=>number
 constructor(kit:Kit,scene:THREE.Object3D,spot:()=>Vec|null,floor:(p:Vec)=>number,winter:boolean){
  this.spot=spot;this.floor=floor
  for(const [i,c] of (winter?[0xd9694a,0xb98a5c,0xd9694a]:[0x7fa8e8,0xffd25e,0xf59a8a]).entries()){
   const at=spot();if(!at)continue
   const o=new THREE.Group(),put=(g:THREE.BufferGeometry,col:number,x:number,y:number,z:number,s:[number,number,number]=[1,1,1],ink:number|false=.014)=>{const m=kit.mesh(g,col,{ink,shadow:ink!==false});m.position.set(x,y,z);m.scale.set(...s);o.add(m);return m}
   put(new THREE.SphereGeometry(.13,14,10),c,0,.16,0,[1,.95,1.15]);put(new THREE.SphereGeometry(.09,12,8),0xfffaf0,0,.13,.05,[.95,.9,1],false);put(new THREE.SphereGeometry(.09,12,10),c,0,.29,.08);put(new THREE.ConeGeometry(.024,.06,7),0xf2a53a,0,.28,.18,[1,1,1],false).rotation.x=Math.PI/2;put(new THREE.BoxGeometry(.07,.02,.14),c,0,.17,-.18,[1,1,1],.01).rotation.x=.35
   for(const s of [-1,1]){put(new THREE.SphereGeometry(.016,8,6),0x2a2030,s*.045,.31,.15,[1,1,1],false);put(new THREE.CylinderGeometry(.008,.008,.07,5),0xe58a3a,s*.04,.03,0,[1,1,1],false);const w=new THREE.Group(),m=kit.mesh(new THREE.SphereGeometry(.09,10,6),c,{ink:.011,shadow:false});m.scale.set(.32,.75,1.15);m.position.set(s*.02,-.03,-.02);w.add(m);w.position.set(s*.115,.2,0);w.userData.wing=s;o.add(w)}
   scene.add(o);this.all.push({o,at,y:floor(at),to:{...at},next:i*700,hop:-1e9,from:{...at},fly:0,dir:i*2,p:i*1.7})
  }
 }
 frame(now:number,scares:{x:number;z:number;fast:boolean}[],calm:boolean){
  for(const b of this.all){
   const wings=b.o.children.filter(c=>c.userData.wing!==undefined)
   if(b.fly){
    // Off over the trees, and down somewhere quieter a while later
    const e=(now-b.fly)/1000,down=e>9;if(e>2.2&&!down){b.o.visible=false;continue}
    if(down&&!b.o.visible){const s=this.spot();if(!s||scares.some(q=>Math.hypot(q.x-s.x,q.z-s.z)<3)){b.fly=now-8900;continue}b.at={...s};b.to={...s};b.y=this.floor(s);b.o.visible=true;b.fly=now-9000}
    const q=down?Math.max(0,1-(e-9)/1.6):e/2.2,far=q*q*7+q*2;b.o.position.set(b.at.x+Math.sin(b.dir)*far,b.y+q*5.5+(q>0&&q<1?Math.sin(now/70)*.05:0),b.at.z+Math.cos(b.dir)*far);b.o.rotation.set(down?.25:-.35,b.dir+(down?Math.PI:0),0)
    for(const w of wings)w.rotation.z=(w.userData.wing as number)*(1.1+Math.sin(now/38+b.p)*.9);if(down&&q<=0){b.fly=0;b.next=now+900;b.o.rotation.x=0}continue
   }
   const fright=scares.find(s=>Math.hypot(s.x-b.at.x,s.z-b.at.z)<(s.fast?2.3:.95));if(fright){b.fly=now;b.dir=Math.atan2(b.at.x-fright.x,b.at.z-fright.z)+Math.sin(now)*.5;continue}
   if(now>b.next){b.next=now+500+Math.abs(Math.sin(now*.37+b.p))*2100;if(Math.sin(now*.013+b.p)>-.2){const a=now*.7+b.p,to={x:b.at.x+Math.sin(a)*.38,z:b.at.z+Math.cos(a)*.38};if(Math.abs(this.floor(to)-b.y)<.03&&Math.hypot(to.x,to.z)<9.5){b.from={...b.at};b.to=to;b.hop=now;b.dir=Math.atan2(to.x-b.at.x,to.z-b.at.z)}}}
   const e=Math.min(1,(now-b.hop)/260);b.at={x:b.from.x+(b.to.x-b.from.x)*e,z:b.from.z+(b.to.z-b.from.z)*e};if(e>=1)b.from={...b.at}
   const peck=e>=1&&!calm?Math.max(0,Math.sin(now/210+b.p)*Math.sin(now/900+b.p)-.35):0;b.o.position.set(b.at.x,b.y+Math.sin(e*Math.PI)*.17,b.at.z);b.o.rotation.set(peck*1.3,b.dir,0);for(const w of wings)w.rotation.z=(w.userData.wing as number)*Math.sin(e*Math.PI)*.8
  }
 }
}
