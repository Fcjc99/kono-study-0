import * as THREE from 'three'
import type {Light} from '../../store/konoWorld'
import {CURVE} from './isleLand'
import type {Spot} from './land'
import {skyPainting} from './paint'
import {seaRound} from './scenery'
import {bend,bendUniform,SKY,Studio} from './studio'

/** What every place away from KONO's island shares (the Lantern Isles, the campfire in Focus): the sky and the light
 * of the hour, the sea, a camera, and how often to draw. */
const PHASE:Record<Light,'morning'|'afternoon'|'evening'|'night'>={dawn:'morning',day:'afternoon',dusk:'evening',night:'night'}
export type Pin={x:number;y:number}
export abstract class Scene3D extends Studio{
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
 /** Longer than this between pictures (ms) means the device is struggling */
 protected usual=25
 /** How sharp the picture is (pixels for each point of the screen), step by step as a device struggles */
 protected steps=[1.75,1.35,1.1,.85,.65,.5]
 /** The least time between pictures (ms), when there's no need for more */
 protected pace=0
 private ups=0
 private smooth=0
 private held=false
 /** The most pixels to draw, however big the screen is */
 protected most=Infinity
 /** How hard the device is finding it: 0 not at all, 1 as much as it goes */
 protected get strain(){return this.slow/(this.steps.length-1)}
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
  if(!w||!h)return;this.w=w;this.h=h;this.ratio=Math.min(window.devicePixelRatio||1,this.steps[this.slow],Math.sqrt(this.most/(w*h)));this.renderer.setPixelRatio(this.ratio);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.fit(w/h);this.camera.updateProjectionMatrix()
  const a=w/h;if(a<1){this.sky.repeat.set(a,1);this.sky.offset.set((1-a)/2,0)}else{this.sky.repeat.set(1,1/a);this.sky.offset.set(0,1-1/a)}
 }
 protected abstract fit(aspect:number):void
 /** Whether it's time for another picture. On a slow device one waits for the last to be finished, and then a little
  * longer, so the page gets its turn; if they keep coming slowly, they're drawn a little softer. */
 private due(now:number):boolean{
  const gl=this.renderer.getContext() as WebGL2RenderingContext
  if(this.fence){if(now-this.sent<1500&&gl.getSyncParameter(this.fence,gl.SYNC_STATUS)===gl.UNSIGNALED)return false;gl.deleteSync(this.fence);this.fence=null;const took=now-this.sent;this.easy=took>60?now+Math.min(300,took*.4):0}
  if(now<this.easy){this.held=true;return false}
  if(this.pace&&this.last&&now-this.last<this.pace-4)return false
  const gap=this.last?now-this.last:0;this.last=now
  // A gap this waited for on purpose says nothing about the device, and nor does coming back to the page.
  if(!gap||this.held||gap>1500){this.held=false;return true}
  this.gaps.push(gap);if(this.gaps.length<(gap>200?5:45))return true
  const usual=this.gaps.sort((a,b)=>a-b)[this.gaps.length>>1],most=this.steps.length-1,slow=this.slow;this.gaps=[]
  if(usual>Math.max(this.pace*1.5,this.slow<3?this.usual:this.usual*2.4)){this.smooth=0;this.slow=Math.min(most,this.slow+(usual>200?2:1))}
  // A slow moment passes: after a while of keeping up easily it gets sharper again (a few times at most, so it never goes back and forth)
  else if(this.slow&&this.ups<4&&usual<Math.max(this.pace*1.15,this.usual*.55)&&++this.smooth>=3){this.smooth=0;this.ups++;this.slow--}
  if(this.slow!==slow)this.resize(this.w,this.h)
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
let glow:THREE.CanvasTexture|null=null
const glowMap=()=>{if(!glow){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!,r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,224,150,.95)');r.addColorStop(.35,'rgba(255,190,90,.45)');r.addColorStop(1,'rgba(255,170,70,0)');g.fillStyle=r;g.fillRect(0,0,128,128);glow=new THREE.CanvasTexture(c);glow.colorSpace=THREE.SRGBColorSpace}return glow}
/** The glow round something lit; turn it to the camera. */
export const haloFigure=()=>new THREE.Mesh(new THREE.CircleGeometry(1.5,30),bend(new THREE.MeshBasicMaterial({map:glowMap(),transparent:true,opacity:.85,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending})))
