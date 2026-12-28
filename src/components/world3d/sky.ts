import * as THREE from 'three'

/** Lantern night and New Year: paper lanterns drifting up over the sea, or fireworks. Neither flashes: fireworks open
 * and fade softly, and with gentle motion there are fewer of them. */
const GRAIN=70
type Lamp={o:THREE.Sprite;v:number;p:number;own:boolean}
type Burst={o:THREE.Points;v:Float32Array;age:number;life:number}
export class Sky{
 parts:THREE.Object3D[]=[]
 private lamps:Lamp[]=[]
 private bursts:Burst[]=[]
 private next=0
 private paper:THREE.SpriteMaterial|null=null
 private scene:THREE.Scene
 private calm:boolean
 private kind:'lanterns'|'fireworks'
 constructor(scene:THREE.Scene,kind:'lanterns'|'fireworks',calm:boolean){
  this.scene=scene;this.calm=calm;this.kind=kind
  if(kind==='lanterns')for(let i=0;i<16;i++)this.put(new THREE.Vector3(-17+((i*7.3)%34),-1+((i*3.7)%10),-15-((i*5.1)%9)),false,.75+((i*.37)%1)*.6)
  else for(let i=0;i<5;i++){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(GRAIN*3),3));const o=new THREE.Points(g,new THREE.PointsMaterial({size:.34,map:this.dot(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));o.frustumCulled=false;o.visible=false;scene.add(o);this.parts.push(o);this.bursts.push({o,v:new Float32Array(GRAIN*3),age:9,life:2.4})}
 }
 private dot(){const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d')!,q=g.createRadialGradient(16,16,1,16,16,15);q.addColorStop(0,'#fff');q.addColorStop(.35,'rgba(255,255,255,.85)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,32,32);return new THREE.CanvasTexture(c)}
 private lampPaint(){
  if(!this.paper){const c=document.createElement('canvas');c.width=96;c.height=128;const g=c.getContext('2d')!,q=g.createRadialGradient(48,76,4,48,64,62);q.addColorStop(0,'#fff6c9');q.addColorStop(.42,'#ffb95e');q.addColorStop(1,'rgba(240,120,60,0)');g.globalAlpha=.55;g.fillStyle=q;g.fillRect(0,0,96,128);g.globalAlpha=1
   g.beginPath();g.moveTo(26,34);g.quadraticCurveTo(48,14,70,34);g.quadraticCurveTo(78,66,64,94);g.lineTo(32,94);g.quadraticCurveTo(18,66,26,34);g.closePath();const b=g.createLinearGradient(0,20,0,98);b.addColorStop(0,'#ef8f55');b.addColorStop(.6,'#ffc873');b.addColorStop(1,'#fff0b0');g.fillStyle=b;g.fill();g.lineWidth=4;g.strokeStyle='#7a4130';g.stroke();g.lineWidth=2;g.globalAlpha=.45;for(const x of [38,58]){g.beginPath();g.moveTo(x,24);g.quadraticCurveTo(x+(x<48?-6:6),62,x,94);g.stroke()}
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;this.paper=new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false})}
  return this.paper
 }
 private put(at:THREE.Vector3,own:boolean,size:number){const o=new THREE.Sprite(this.lampPaint());o.scale.set(size*.75,size,1);o.position.copy(at);o.renderOrder=2;this.scene.add(o);this.parts.push(o);this.lamps.push({o,v:.22+Math.random()*.16,p:Math.random()*9,own})}
 lantern(from:THREE.Vector3){if(this.kind!=='lanterns')return;this.put(from,true,.8);this.lamps[this.lamps.length-1].v=.62}
 frame(now:number,dt:number){
  const t=now/1000
  for(const l of this.lamps){l.o.position.y+=l.v*dt;l.o.position.x+=Math.sin(t*.4+l.p)*dt*.22;if(l.own)l.o.position.z-=dt*.5;l.o.material.rotation=0;if(l.o.position.y>13&&!l.own){l.o.position.y=-1.5}}
  if(this.kind!=='fireworks')return
  if(now>this.next){this.next=now+(this.calm?3600:1300)+Math.random()*1100;const b=this.bursts.find(q=>q.age>=q.life);if(b){
   const c=new THREE.Vector3((Math.random()-.5)*22,6.5+Math.random()*4.5,-17-Math.random()*5),p=b.o.geometry.attributes.position as THREE.BufferAttribute,power=2.6+Math.random()*1.6;for(let i=0;i<GRAIN;i++){const y=1-2*(i+.5)/GRAIN,r=Math.sqrt(1-y*y),a=i*2.4;b.v.set([Math.cos(a)*r*power,y*power,Math.sin(a)*r*power],i*3);p.setXYZ(i,c.x,c.y,c.z)}
   p.needsUpdate=true;b.age=0;b.o.visible=true;(b.o.material as THREE.PointsMaterial).color.setHex([0xffd36a,0xff9ab0,0x9fd4ff,0xb9f0a8,0xd6b8ff][Math.floor(Math.random()*5)])}}
  for(const b of this.bursts){if(b.age>=b.life){b.o.visible=false;continue}b.age+=dt;const p=b.o.geometry.attributes.position as THREE.BufferAttribute,a=p.array as Float32Array,drag=Math.exp(-1.5*dt);for(let i=0;i<a.length;i++){b.v[i]*=drag;if(i%3===1)b.v[i]-=.9*dt;a[i]+=b.v[i]*dt}p.needsUpdate=true;const e=b.age/b.life;(b.o.material as THREE.PointsMaterial).opacity=Math.min(1,e*7)*Math.pow(1-e,1.3)*.95}
 }
}
