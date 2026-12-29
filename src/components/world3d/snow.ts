import * as THREE from 'three'
import {batch,type Pooled} from './batch'
import type {Kit} from './friends'
import {SNOWBALLS,type Spot} from './land'

/** Two snowballs to push about in winter. They grow as they roll; bring them together and there's a snowman, a
 * perfect one if the head is about two thirds of the body. Off the snow, or into the sea, and one starts again. */
export type Host={scene:THREE.Scene;kit:Kit;pool:(m:THREE.Material)=>Pooled|null;still:boolean;open:(p:Spot,margin:number)=>boolean;ashore:(p:Spot)=>boolean;heightAt:(p:Spot)=>number
 puff:(at:THREE.Vector3,color:number,x:number,z:number)=>void;/** First touched; put together (perfectly?); too small yet */touched:()=>void;built:(perfect:boolean)=>void;small:()=>void}
const SMALL=.34,BIG=.95,READY=.5
export class Snow{
 private h:Host
 private balls:{o:THREE.Group;x:number;z:number;vx:number;vz:number;r:number;home:Spot}[]
 private man:{o:THREE.Group;at:number}|null=null
 private hinted=false
 private bumped=0
 constructor(h:Host){
  this.h=h;this.balls=SNOWBALLS.map(home=>{const o=new THREE.Group(),m=h.kit.mesh(new THREE.IcosahedronGeometry(1,4),0xfbfcff,{ink:.03});o.add(m);
   // A few dents and a leaf or two, so it can be seen to roll
   for(let i=0;i<9;i++){const a=i*2.4,y=1-(i+.5)/4.5,q=Math.sqrt(1-y*y),d=h.kit.mesh(new THREE.SphereGeometry(i%4===3?.09:.17,10,8),i%4===3?0x9cbf4f:0xe3eaf8,{ink:false,shadow:false});d.position.set(Math.cos(a)*q*.95,y*.95,Math.sin(a)*q*.95);o.add(d)}
   batch(o,new Set(),h.pool);h.scene.add(o);return {o,x:home.x,z:home.z,vx:0,vz:0,r:SMALL,home}})
  for(const b of this.balls)this.show(b)
 }
 private show(b:Snow['balls'][number]){b.o.scale.setScalar(b.r);b.o.position.set(b.x,this.h.heightAt(b)+b.r*.94,b.z)}
 /** KONO at `k`, walking at `vx`,`vz`. */
 frame(now:number,dt:number,k:Spot,vx:number,vz:number,busy:boolean){
  const {h}=this
  if(this.man){const e=(now-this.man.at)/500;this.man.o.scale.setScalar(h.still||e>=1?1:Math.max(.01,1+Math.sin(e*Math.PI*1.5)*(1-e)*.35-(1-e)*(1-e)))}
  for(const b of this.balls){
   const dx=b.x-k.x,dz=b.z-k.z,d=Math.hypot(dx,dz)||.01,min=.42+b.r;let push=0
   if(!busy&&d<min){const nx=dx/d,nz=dz/d,into=Math.max(0,vx*nx+vz*nz);if(into>.2){push=into;b.vx=nx*into*1.08;b.vz=nz*into*1.08;if(!this.hinted){this.hinted=true;h.touched()}}}
   const s=Math.hypot(b.vx,b.vz);if(s<.03){b.vx=b.vz=0;continue}
   const x=b.x+b.vx*dt,z=b.z+b.vz*dt,p={x,z}
   if(!h.ashore(p)||h.heightAt(p)<-.3){for(let i=0;i<8;i++)h.puff(new THREE.Vector3(b.x,h.heightAt(b)+b.r,b.z),0xffffff,Math.sin(i)*1.6,Math.cos(i)*1.6);b.x=b.home.x;b.z=b.home.z;b.vx=b.vz=0;b.r=SMALL;this.show(b);continue}
   if(!h.open(p,b.r*.7)||Math.abs(h.heightAt(p)-h.heightAt(b))>.3){b.vx*=-.25;b.vz*=-.25;continue}
   b.x=x;b.z=z;b.r=Math.min(BIG,b.r+s*dt*.035);const axis=new THREE.Vector3(b.vz/s,0,-b.vx/s);b.o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis,s*dt/b.r));if(!push){const q=Math.exp(-2.6*dt);b.vx*=q;b.vz*=q}
   this.show(b);if(Math.random()<dt*5)h.puff(new THREE.Vector3(b.x,h.heightAt(b)+.08,b.z),0xffffff,-b.vx*.3,-b.vz*.3)
  }
  const [a,b]=this.balls,gap=Math.hypot(a.x-b.x,a.z-b.z);if(gap<a.r+b.r&&now-this.bumped>1500){
   this.bumped=now;const low=a.r>=b.r?a:b,top=low===a?b:a;if(low.r<READY||top.r<READY*.72){const q=gap||1;top.vx=(top.x-low.x)/q*1.6;top.vz=(top.z-low.z)/q*1.6;h.small();return}
   const share=top.r/low.r,perfect=low.r>=.58&&share>.56&&share<.84;if(this.man)h.scene.remove(this.man.o);this.man={o:this.figure(low.r,top.r,perfect),at:now};this.man.o.position.set(low.x,h.heightAt(low),low.z);h.scene.add(this.man.o)
   for(let i=0;i<12;i++)h.puff(new THREE.Vector3(low.x,h.heightAt(low)+low.r,low.z),0xffffff,Math.sin(i*.52)*2,Math.cos(i*.52)*2);for(const s of this.balls){s.x=s.home.x;s.z=s.home.z;s.vx=s.vz=0;s.r=SMALL;this.show(s)}h.built(perfect)}
 }
 private figure(R:number,r:number,perfect:boolean){
  const {kit}=this.h,g=new THREE.Group(),put=(geo:THREE.BufferGeometry,c:number,x:number,y:number,z:number,o:Parameters<Kit['mesh']>[2]={},turn?:[number,number,number])=>{const m=kit.mesh(geo,c,{ink:.02,...o});m.position.set(x,y,z);if(turn)m.rotation.set(...turn);g.add(m);return m},hy=R*1.72+r*.72
  put(new THREE.IcosahedronGeometry(R,4),0xfbfcff,0,R*.92,0,{ink:.03});put(new THREE.IcosahedronGeometry(r,4),0xfbfcff,0,hy,0,{ink:.03});for(const s of [-1,1])put(new THREE.SphereGeometry(r*.12,12,9),0x2a2430,s*r*.34,hy+r*.18,r*.88,{ink:false});put(new THREE.ConeGeometry(r*.13,r*.62,10),0xf2893a,0,hy-r*.02,r*1.2,{ink:.014},[Math.PI/2,0,0])
  for(let i=0;i<5;i++){const a=-.55+i*.275;put(new THREE.SphereGeometry(r*.06,8,6),0x2a2430,Math.sin(a)*r*.62,hy-r*.34-Math.cos(a)*r*.1,r*.84,{ink:false})}
  put(new THREE.TorusGeometry(r*.74,r*.17,10,26),perfect?0xe2574c:0x6f9fd0,0,hy-r*.72,0,{ink:.018},[Math.PI/2,0,0]);put(new THREE.CapsuleGeometry(r*.14,r*.5,4,10),perfect?0xe2574c:0x6f9fd0,r*.42,hy-r*1.12,r*.62,{ink:.016},[.25,0,.2])
  for(const s of [-1,1])put(new THREE.CylinderGeometry(.022,.035,R*1.1,6),0x8a5638,s*(R+.24),R*1.2,0,{ink:.012},[0,0,-s*.95]);for(const y of [1.25,.95])put(new THREE.SphereGeometry(R*.075,8,6),perfect?0xf2c14e:0x2a2430,0,R*y,R*.95,{ink:.01})
  if(perfect){for(let i=0;i<5;i++){const a=i/5*Math.PI*2;put(new THREE.ConeGeometry(r*.13,r*.32,4),0xffd152,Math.cos(a)*r*.36,hy+r*1.06,Math.sin(a)*r*.36,{ink:.012,glow:.3})}put(new THREE.CylinderGeometry(r*.44,r*.44,r*.17,16),0xffd152,0,hy+r*.88,0,{ink:.016,glow:.2})}
  batch(g,new Set(),this.h.pool);return g
 }
}
