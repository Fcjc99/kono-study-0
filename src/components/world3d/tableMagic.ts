import * as THREE from 'three'
import type {LookId} from '../mahjongLook'
import type {ThrowId} from '../throwLook'
import {batch} from './batch'

/** What mahjong's moves look like: light that trails a thrown tile, sparks where it lands, a show for each call, and a
 * dragon of light when somebody wins. Everything is made once; what isn't in use isn't drawn. Each table has colors and
 * small things of its own (petals, bubbles, leaves, honey sparks or stars), which also drift over it when it's quiet. */
type V=THREE.Vector3
const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z)
/** The shapes a spark can have */
const GLOW=0,STAR=1,PETAL=2,LEAF=3,BUBBLE=4,FLAKE=5,FLAME=6,HEART=7
type Shape=typeof GLOW|typeof STAR|typeof PETAL|typeof LEAF|typeof BUBBLE|typeof FLAKE|typeof FLAME|typeof HEART
type Spark={p:V;v:V;life:number;fade:number;size:number;color:THREE.Color;shape:Shape;fall:number;drag:number;turn:number;spin:number;sway:number}
const MOST=620,/** How many pieces a dragon is made of */BODY=58
export const MAGIC:Record<LookId,{bits:Shape;colors:number[];/** The dragon: body, belly and mane */dragon:[number,number,number]}>={
 garden:{bits:LEAF,colors:[0x8fe07a,0x4fc07a,0xffe07a],dragon:[0x3fc07f,0xfff0b0,0xffc53d]},
 sakura:{bits:PETAL,colors:[0xffd0e2,0xff9dc4,0xffffff],dragon:[0xff8fbb,0xfff0f6,0xffffff]},
 tide:{bits:BUBBLE,colors:[0xbff4ff,0x6fd6f0,0xffffff],dragon:[0x3fb0e6,0xe6fbff,0xffb08a]},
 honey:{bits:GLOW,colors:[0xffd34d,0xffa52e,0xfff3c0],dragon:[0xffb52e,0xfff3c0,0x9a5a1c]},
 night:{bits:STAR,colors:[0xfff2a8,0xc9c0ff,0xffffff],dragon:[0x8d7bff,0xe9e4ff,0xffe79a]},
}
/** The friends each have a way of throwing too: Moss's is all leaves. */
export type Style=ThrowId|'leaves'
const STYLE:Record<Style,{colors:number[];shape:Shape;/** How its trail drifts */up:number}>={
 stars:{colors:[0xffd34d,0xfff3a8,0xffa94d],shape:STAR,up:0},flame:{colors:[0xff8a3d,0xff5a2e,0xffb53d],shape:FLAME,up:1},frost:{colors:[0xa6e9ff,0xe6fbff,0x6fcdf5],shape:FLAKE,up:-.3},petals:{colors:[0xffb3d1,0xff8fbb,0xffe3ee],shape:PETAL,up:-.2},
 bubbles:{colors:[0x9be4ff,0xd6f6ff,0xffc6e4],shape:BUBBLE,up:.6},bolt:{colors:[0xffe14d,0x9fe8ff,0xffffff],shape:STAR,up:0},hearts:{colors:[0xffa3bd,0xffc9d8,0xff86a8],shape:HEART,up:.5},rainbow:{colors:[0xff7d78,0xffb03d,0xffe14d,0x7ccf5a,0x55b4f0,0xb48cff],shape:STAR,up:0},leaves:{colors:[0x8fe07a,0xffd34d,0x4fc07a],shape:LEAF,up:-.2},
}
const upright=(s:Shape)=>s===FLAME||s===HEART||s===BUBBLE
const ease=(t:number)=>t<.5?2*t*t:1-(-2*t+2)**2/2,clamp=(x:number)=>Math.min(1,Math.max(0,x))

/** A ribbon of light through some points, always turned to the camera. */
class Ribbon{
 mesh:THREE.Mesh;private at:Float32Array;private uv:Float32Array;private mat:THREE.ShaderMaterial;private n:number
 constructor(n:number,jag=false){
  this.n=n;  this.at=new Float32Array(n*6);this.uv=new Float32Array(n*4);const g=new THREE.BufferGeometry(),ix:number[]=[];for(let i=0;i<n-1;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}
  g.setAttribute('position',new THREE.BufferAttribute(this.at,3));g.setAttribute('uv',new THREE.BufferAttribute(this.uv,2));g.setIndex(ix)
  this.mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:!jag,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{c:{value:new THREE.Color()},k:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform vec3 c;uniform float k;varying vec2 u;void main(){float e=1.-abs(u.y*2.-1.),core=smoothstep(.45,.9,e),a=smoothstep(0.,.75,e)*u.x*k;gl_FragColor=vec4(mix(c,vec3(1.),core*.85)*a,a*.62);}`})
  this.mesh=new THREE.Mesh(g,this.mat);this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=6
 }
 show(points:V[],wide:(u:number)=>number,color:THREE.ColorRepresentation,k:number,cam:V,bright:(u:number)=>number=u=>u){
  const m=points.length;this.mesh.visible=m>1&&k>.01;if(!this.mesh.visible)return
  this.mat.uniforms.c.value.set(color);this.mat.uniforms.k.value=k;const side=v(),dir=v()
  for(let i=0;i<this.n;i++){
   const j=Math.min(i,m-1),p=points[j],u=j/(m-1);dir.copy(points[Math.min(m-1,j+1)]).sub(points[Math.max(0,j-1)]);side.copy(cam).sub(p).cross(dir).normalize().multiplyScalar(wide(u))
   this.at.set([p.x+side.x,p.y+side.y,p.z+side.z,p.x-side.x,p.y-side.y,p.z-side.z],i*6);this.uv.set([bright(u),0,bright(u),1],i*4)
  }
  for(const a of ['position','uv'])this.mesh.geometry.attributes[a].needsUpdate=true
 }
 hide(){this.mesh.visible=false}
 dispose(){this.mesh.geometry.dispose();this.mat.dispose()}
}

export class TableMagic{
 private sparks:Spark[]=[]
 private cloud:THREE.Points
 private at=new Float32Array(MOST*3);private tint=new Float32Array(MOST*4);private look2=new Float32Array(MOST*3)
 private trails=Array.from({length:3},()=>({r:new Ribbon(20),pts:[] as V[],id:-1,color:0xffffff,k:0}))
 private bolts=Array.from({length:4},()=>({r:new Ribbon(14,true),life:1,from:v(),to:v(),pts:[] as V[],next:0,color:0xfff3a0}))
 private beams=Array.from({length:5},()=>({o:this.beam(),life:1,long:1,wide:.5}))
 private shocks=Array.from({length:6},()=>({o:this.shock(),life:1,size:1,pace:1}))
 private shade:THREE.Mesh;private dim=0;private dimTo=0;private dimTill=0
 private jobs:{at:number;run:()=>void}[]=[]
 private dragon:{o:THREE.Group;head:THREE.Group;scales:THREE.InstancedMesh;belly:THREE.InstancedMesh;fins:THREE.InstancedMesh;mats:THREE.MeshToonMaterial[];born:number;home:V;wake:Ribbon}|null=null
 private look:LookId='garden'
 private drift=0
 private clock=0
 /** A soft pool of light in front of whoever's turn it is */
 private pool:THREE.Mesh;private poolAt=v();private poolOn=0;private poolTo:V|null=null
 private seen=0
 /** How hard the table should shake now (taken by the table) */
 quake=0
 /** How many of the sparks to make: fewer on a device that's struggling */
 rich=1
 private scene:THREE.Scene
 private top:number
 private ramp:THREE.Texture
 private air:boolean
 private round:number
 /** `round`: a round table this big, its middle this far down (else mahjong's square one). `air`: things drift over it */
 constructor(scene:THREE.Scene,top:number,ramp:THREE.Texture,{round=0,z=0,air=true}:{round?:number;z?:number;air?:boolean}={}){
  this.scene=scene;this.top=top;this.ramp=ramp;this.air=air;this.round=round
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.at,3));g.setAttribute('tint',new THREE.BufferAttribute(this.tint,4));g.setAttribute('look',new THREE.BufferAttribute(this.look2,3));g.setDrawRange(0,0)
  this.cloud=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{tall:{value:800}},
   vertexShader:'attribute vec4 tint;attribute vec3 look;uniform float tall;varying vec4 t;varying vec2 s;void main(){t=tint;s=look.yz;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=look.x*tall*projectionMatrix[1][1]*.5/-m.z;}',
   fragmentShader:`varying vec4 t;varying vec2 s;
    void main(){
     vec2 q=(gl_PointCoord-.5)*2.;float a=s.y,cs=cos(a),sn=sin(a);vec2 p=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs);float r=length(q);int k=int(s.x+.5);
     if(r>1.)discard;
     if(k==0){float g=pow(1.-r,2.2),c=smoothstep(.34,.1,r);gl_FragColor=vec4((t.rgb*g*1.25+vec3(c*.8))*t.a,(g*.35+c*.5)*t.a);return;}
     if(k==1){float d=abs(p.x*p.y)*9.+r*.9,c=smoothstep(1.,.35,d),g=pow(1.-r,2.5)*.55;gl_FragColor=vec4(mix(t.rgb,vec3(1.),c*.55)*(c+g)*t.a,(c*.9+g*.3)*t.a);return;}
     if(k==4){float e=smoothstep(.98,.86,r)*smoothstep(.62,.84,r),h=smoothstep(.2,.1,length(q-vec2(-.34,-.36)));float b=max(e*.85,h)+smoothstep(.9,.0,r)*.1;gl_FragColor=vec4(mix(t.rgb,vec3(1.),h)*b*t.a,b*t.a);return;}
     float m;if(k==2){vec2 w=vec2(p.x*1.5,p.y);m=smoothstep(.9,.82,length(w-vec2(0.,-.02)))*smoothstep(.0,.06,length(vec2(p.x*1.6,p.y+.92))-.2);}
     else if(k==3){float w=.52*(1.-p.y*p.y);m=smoothstep(w,w-.08,abs(p.x));m*=1.-.35*smoothstep(.06,.0,abs(p.x));}
     else if(k==5){float n=mod(atan(p.y,p.x)+.5236,1.0472)-.5236;vec2 w=vec2(cos(n),abs(sin(n)))*r;m=max(smoothstep(.13,.05,w.y)*smoothstep(.96,.88,w.x),smoothstep(.13,.05,abs(w.y*.5-(w.x-.5)*.866))*step(.48,w.x)*smoothstep(.36,.28,w.y));}
     else if(k==6){float u=clamp((.92-p.y)/1.8,0.,1.),w=1.18*pow(u,.42)*(1.-u);m=smoothstep(w,w-.16,abs(p.x));vec3 f=mix(t.rgb,vec3(1.,.93,.55),smoothstep(w*.75,w*.15,abs(p.x))*smoothstep(.75,.2,u));gl_FragColor=vec4(f*m*t.a*1.1,m*t.a*.85);return;}
     else if(k==7){vec2 w=vec2(p.x*1.32,.16-p.y*1.3);float e=dot(w,w)-1.;m=smoothstep(.06,-.06,e*e*e-w.x*w.x*w.y*w.y*w.y);gl_FragColor=vec4(mix(t.rgb,vec3(1.),smoothstep(.34,.12,length(p-vec2(-.34,-.3)))*.8)*m*t.a,m*t.a);return;}
     else m=smoothstep(.95,.6,r);
     vec3 c=t.rgb*(.9+.14*p.y);gl_FragColor=vec4(c*m*t.a,m*t.a);
    }`}))
  this.cloud.frustumCulled=false;this.cloud.renderOrder=7;scene.add(this.cloud)
  this.shade=new THREE.Mesh((round?new THREE.CircleGeometry(round,72):new THREE.PlaneGeometry(60,60)).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x140a33,transparent:true,opacity:0,depthWrite:false}));this.shade.position.y=top+.012;this.shade.position.z=z;this.shade.renderOrder=3;this.shade.visible=false;scene.add(this.shade)
  this.pool=new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{k:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float k;varying vec2 u;void main(){float a=pow(max(0.,1.-length(u)),1.6)*k;gl_FragColor=vec4(vec3(1.,.86,.45)*a,a*.3);}'}));this.pool.position.y=top+.016;this.pool.renderOrder=2;this.pool.visible=false;scene.add(this.pool)
  for(const t of this.trails)scene.add(t.r.mesh);for(const b of this.bolts)scene.add(b.r.mesh);for(const b of this.beams)scene.add(b.o);for(const s of this.shocks)scene.add(s.o)
 }
 /** Everything here that moves (the table joins what doesn't into one piece). */
 get parts():THREE.Object3D[]{return [this.cloud,this.shade,this.pool,...this.trails.map(t=>t.r.mesh),...this.bolts.map(b=>b.r.mesh),...this.beams.map(b=>b.o),...this.shocks.map(s=>s.o)]}
 /** Whose turn it is: where they sit (null: nobody's). */
 turn(at:V|null){this.poolTo=at?at.clone():null;if(at&&this.poolOn<.02)this.poolAt.copy(at)}
 dress(look:LookId){this.look=look;this.sparks=[]}
 get busy(){return this.jobs.length>0||this.sparks.some(s=>s.fade>.3)||this.trails.some(t=>t.k>0)||this.bolts.some(b=>b.life<1)||this.beams.some(b=>b.life<1)||this.shocks.some(s=>s.life<1)||!!this.dragon?.o.visible||!!this.bird?.o.visible||this.dim>.01}
 private beam(){const o=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,28,1,true).translate(0,.5,0),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{c:{value:new THREE.Color()},k:{value:0},t:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float k,t;varying vec2 u;void main(){float s=.62+.38*sin(u.x*50.+sin(u.y*5.-t*7.)*2.),a=pow(1.-u.y,1.5)*s*k;gl_FragColor=vec4(mix(c,vec3(1.),pow(1.-u.y,5.)*.7)*a,a*.35);}'}));o.visible=false;o.renderOrder=5;o.frustumCulled=false;return o}
 private shock(){const o=new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{c:{value:new THREE.Color()},k:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float k;varying vec2 u;void main(){float r=length(u),w=.05+.16*k,a=smoothstep(w,0.,abs(r-.82))*k+smoothstep(.82,.2,.82-r+.2)*step(r,.82)*.16*k;gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(w*.4,0.,abs(r-.82))*.8)*a,a*.5);}'}));o.visible=false;o.renderOrder=4;o.frustumCulled=false;return o}
 private later(ms:number,run:()=>void){this.jobs.push({at:this.clock+ms,run})}
 private spark(p:V,speed:V,color:number,{size=.12,fade=1,shape=GLOW as Shape,fall=0,drag=1.2,spin=0,sway=0,turn=Math.random()*6.3}={}){if(this.rich<1&&Math.random()>this.rich)return;const s:Spark={p:p.clone(),v:speed,life:0,fade,size,color:new THREE.Color(color),shape,fall,drag,turn,spin,sway};if(this.sparks.length<MOST)this.sparks.push(s);else this.sparks[Math.floor(Math.random()*MOST)]=s}
 private burst(p:V,colors:number[],n:number,{out=2.4,up=2,size=.13,fade=1.2,shape=GLOW as Shape,fall=3.2,drag=1.4,flat=false}={}){for(let i=0;i<n;i++){const a=i*2.399+Math.random()*.5,k=.35+Math.random()*.65;this.spark(p,v(Math.cos(a)*out*k,flat?.2*Math.random():up*(.35+Math.random()*.65),Math.sin(a)*out*k),colors[i%colors.length],{size:size*(.6+Math.random()*.8),fade:fade*(.75+Math.random()*.5),shape,fall,drag,spin:(Math.random()-.5)*9})}}
 private ring(p:V,color:number,size:number,pace=1.5){const s=this.shocks.reduce((a,b)=>b.life>a.life?b:a);s.life=0;s.size=size;s.pace=pace;s.o.position.set(p.x,this.top+.03+this.shocks.indexOf(s)*.004,p.z);(s.o.material as THREE.ShaderMaterial).uniforms.c.value.set(color)}
 private pillar(p:V,color:number,wide=.5,long=1.1){const b=this.beams.reduce((a,c)=>c.life>a.life?c:a);b.life=0;b.long=long;b.wide=wide;b.o.position.set(p.x,this.top,p.z);(b.o.material as THREE.ShaderMaterial).uniforms.c.value.set(color)}
 private strike(p:V,color=0xfff3a0){const b=this.bolts.reduce((a,c)=>c.life>a.life?c:a);b.life=0;b.next=0;b.color=color;b.to.set(p.x,this.top+.05,p.z);b.from.set(p.x+(Math.random()-.5)*2.6,this.top+6.5,p.z-2.2+(Math.random()-.5));this.ring(p,color,1.5,2.2);this.burst(p,[color,0xffffff],26,{out:3.4,up:3,size:.12,fade:1.7,shape:STAR});this.quake=Math.max(this.quake,.13)}
 private night(ms:number,deep=.5){this.dimTo=deep;this.dimTill=Math.max(this.dimTill,this.clock+ms)}

 /** A thrown tile, in the air: sparks and a ribbon follow it. */
 follow(id:number,p:V,color:number){
  let t=this.trails.find(t=>t.id===id);if(!t){t=this.trails.reduce((a,b)=>b.k<a.k?b:a);t.id=id;t.pts=[];t.color=color}
  t.k=1;const last=t.pts.at(-1);if(!last||last.distanceToSquared(p)>.0016)t.pts.push(p.clone());if(t.pts.length>20)t.pts.shift()
  const m=MAGIC[this.look];if(Math.random()<.75)this.spark(p.clone().add(v((Math.random()-.5)*.4,-.1,(Math.random()-.5)*.4)),v((Math.random()-.5)*.6,-.1,(Math.random()-.5)*.6),Math.random()<.5?color:m.colors[0],{size:.1+Math.random()*.1,fade:1.9,shape:Math.random()<.35?STAR:GLOW})
 }
 /** Somebody's own way of throwing (yours is chosen on the start card): what trails behind it… */
 trail(id:number,p:V,style:Style){
  const {colors,shape,up}=STYLE[style],r=()=>Math.random()-.5,c=style==='rainbow'?colors[Math.floor(this.clock/70)%colors.length]:colors[0]
  this.follow(id,p,c);const t=this.trails.find(t=>t.id===id);if(t)t.color=c
  for(let i=0;i<2;i++)this.spark(p.clone().add(v(r()*.5,r()*.3,r()*.5)),v(r()*.9,up+r()*.4,r()*.9),colors[Math.floor(Math.random()*colors.length)],{size:shape===FLAME?.26:.17,fade:shape===FLAME?1.9:1.1,shape,drag:1,spin:upright(shape)?0:r()*8,turn:upright(shape)?r()*.7:undefined,sway:shape===BUBBLE||shape===HEART?1:0})
 }
 /** It came down hard. */
 slam(p:V){const q=p.clone().setY(this.top+.1);this.night(620,.3);this.ring(q,0xffffff,4.4,1.5);this.later(70,()=>this.ring(q,0xffe07a,3,1.7));this.burst(q,[0xfff3dc,0xffffff,0xffe07a],34,{out:5,up:1.1,size:.12,fade:1.5});this.quake=Math.max(this.quake,.2)}
 /** …and what happens where it lands. `k`: how much of it. */
 touch(p:V,style:Style,k=1){
  const {colors,shape}=STYLE[style],q=p.clone().setY(this.top+.14),r=()=>Math.random()-.5,n=(x:number)=>Math.round(x*k);this.ring(q,colors[0],1.4+k*.8,1.6)
  if(style==='flame'){this.quake=Math.max(this.quake,.05*k);for(let i=0;i<n(44);i++)this.later(i*9,()=>{const a=i*2.399,d=.25+(i%5)*.13;this.spark(v(q.x+Math.cos(a)*d*1.2,this.top+.12,q.z+Math.sin(a)*d),v(Math.cos(a)*.35,1.5+Math.random()*1.5,Math.sin(a)*.35),colors[i%colors.length],{size:.2+Math.random()*.2,fade:1.25,shape,drag:.9,turn:r()*.5})});this.burst(q,[0xffd34d,0xff8a3d],n(18),{out:3,up:3.4,size:.07,fade:.9})}
  else if(style==='frost'){this.ring(q,0xffffff,1.2,2.6);this.pillar(q,colors[0],.3*k,.9);this.burst(q,colors,n(26),{out:3.2,up:2.1,size:.24,shape,fade:.62,fall:.9,drag:2.4});this.burst(q,[0xffffff,0xbff0ff],n(20),{out:3.6,up:.7,size:.08,fade:1.5,shape:STAR})}
  else if(style==='bolt'){this.night(420,.24*k);this.strike(q,colors[0]);if(k>.8)this.later(90,()=>this.strike(q.clone().add(v(r()*.5,0,r()*.3)),colors[1]))}
  else if(style==='bubbles'||style==='hearts')for(let i=0;i<n(24);i++)this.later(i*14,()=>this.spark(v(q.x+r()*1.1,this.top+.15,q.z+r()*.9),v(r()*1.5,1.1+Math.random()*1.5,r()*1.2),colors[i%colors.length],{size:.2+Math.random()*.22,fade:.6,shape,drag:.7,sway:1.3,turn:shape===HEART?r()*.6:0}))
  else if(style==='rainbow'){colors.forEach((c,i)=>this.later(i*70,()=>this.ring(q,c,1.3+k+i*.22,1.5)));for(let i=0;i<n(54);i++)this.later(i*7,()=>{const a=-Math.PI+i/n(54)*Math.PI;this.spark(q,v(Math.cos(a)*2.7,2.6-Math.sin(a)*1.5,.4),colors[i%colors.length],{size:.27,fade:.8,shape:STAR,fall:2.6,drag:.7,spin:5})})}
  else if(style==='stars'){this.burst(q,colors,n(30),{out:3.4,up:3.1,size:.17,shape,fade:.95});this.pillar(q,colors[0],.24*k,.8)}
  else for(let i=0;i<n(36);i++)this.later(i*8,()=>{const a=i*.55,d=.3+i*.025;this.spark(v(q.x+Math.cos(a)*d,this.top+.15,q.z+Math.sin(a)*d),v(-Math.sin(a)*2.3+Math.cos(a)*.6,1.5,Math.cos(a)*2.3+Math.sin(a)*.6),colors[i%colors.length],{size:.2,fade:.7,shape,fall:1.2,drag:1.1,spin:6,sway:.5})})
 }
 /** Down it comes. */
 land(p:V,color:number){const m=MAGIC[this.look],q=p.clone().setY(this.top+.12);this.ring(q,color,1.25,2);this.burst(q,[color,0xffffff],20,{out:3,up:1.5,size:.1,fade:1.9});this.burst(q,m.colors,8,{out:3.1,up:2.2,size:.19,fade:1.15,shape:m.bits,fall:2.2,drag:1.5})}
 chow(p:V){
  // A whirl of whatever this table's air is full of
  const m=MAGIC[this.look];this.night(1500,.34);this.ring(p,0x7be0c0,2.2);for(let i=0;i<96;i++)this.later(i*9,()=>{const a=i*.42,r=1.9-i*.013;this.spark(v(p.x+Math.cos(a)*r,this.top+.1+i*.016,p.z+Math.sin(a)*r*.8),v(-Math.sin(a)*3.1-Math.cos(a)*.7,1.1,Math.cos(a)*3.1-Math.sin(a)*.7),m.colors[i%m.colors.length],{size:.24,fade:.95,shape:i%3?m.bits:GLOW,drag:.9,spin:6})});this.later(820,()=>{this.ring(p,0xbfffe6,1.6,2);this.burst(p.clone().setY(this.top+.4),m.colors,26,{out:2.8,up:2.5,size:.2,shape:m.bits,fade:.8})})
 }
 pong(p:V){
  // Three tiles, three bolts
  this.night(1500,.46);[0,150,300].forEach((ms,i)=>this.later(ms,()=>this.strike(p.clone().add(v((i-1)*.5,0,0)),[0xffe14d,0xffb03d,0xfff3a0][i])));this.later(470,()=>{this.ring(p,0xffe07a,3.2,1.2);this.burst(p.clone().setY(this.top+.3),[0xffe14d,0xff9f43,0xffffff],40,{out:4,up:3.4,size:.15,shape:STAR,fade:1})})
 }
 kong(p:V){
  // Four pillars of light, and the ground shakes
  this.night(2000,.5);this.quake=Math.max(this.quake,.1);[-1.5,-.5,.5,1.5].forEach((x,i)=>this.later(i*130,()=>{const q=p.clone().add(v(x*.8,0,0));this.pillar(q,[0xff8a5c,0xffcf4d,0x6fe0a0,0x72c8ff][i],.36,1.6);this.ring(q,0xfff3c0,1,2.2);this.quake=Math.max(this.quake,.11)}))
  this.later(640,()=>{this.quake=.26;this.ring(v(0,0,0),0xffcf4d,5.6,.95);this.ring(p,0xffffff,3,1.4);this.burst(p.clone().setY(this.top+.2),[0xffcf4d,0xff8a5c,0xffffff],60,{out:4.6,up:4,size:.16,fade:.9})})
 }
 /** A new hand: the table wakes up, and its air swirls as the tiles go round. */
 deal(){const m=MAGIC[this.look];this.ring(v(),m.colors[0],4.6,.9);this.later(260,()=>this.ring(v(),0xffffff,3.2,1.1));for(let i=0;i<80;i++)this.later(i*17,()=>{const a=i*.31,r=.6+i*.028;this.spark(v(Math.cos(a)*r,this.top+.2,Math.sin(a)*r),v(-Math.sin(a)*2.2+Math.cos(a)*.9,.7,Math.cos(a)*2.2+Math.sin(a)*.9),m.colors[i%m.colors.length],{size:.2,fade:.8,shape:i%3?m.bits:GLOW,spin:5})})}
 flower(p:V){const q=p.clone().setY(this.top+.3);this.ring(q,0xffb0d4,1.7);this.pillar(q,0xffb9da,.34,1.3);for(let i=0;i<34;i++)this.later(i*16,()=>this.spark(q.clone().add(v((Math.random()-.5)*.5,.2,(Math.random()-.5)*.4)),v((Math.random()-.5)*2.4,1.6+Math.random()*1.9,(Math.random()-.5)*2.4),[0xffb0d4,0xffe07a,0xffffff,0xff8fbb][i%4],{size:.22,shape:PETAL,fade:.55,fall:1.6,drag:1.6,spin:5,sway:1}))}
 /** One tile away. */
 ready(p:V){this.night(900,.3);this.ring(p,0xffd34d,2.4);for(let i=0;i<30;i++)this.later(i*20,()=>this.spark(v(p.x+(i/29-.5)*5,this.top+.1,p.z+.5),v(0,2.2+Math.random(),0),i%2?0xffe07a:0xff9f43,{size:.18,fade:1.1,shape:i%3?GLOW:STAR}))}
 /** Won with somebody else's tile: lightning finds it. Won with their own: the dragon wakes. Either way it comes. */
 win(seat:V,tile:V|null,grand=false){
  this.night(grand?5600:4300,.6);if(grand)this.later(1500,()=>this.fly())
  if(tile)[0,170,340].forEach((ms,i)=>this.later(ms,()=>this.strike(tile.clone().add(v((i-1)*.12,0,0)),0xbfe6ff)))
  else{this.pillar(v(),0xffe07a,.9,1.6);this.ring(v(),0xffe07a,4.5,1)}
  this.later(tile?620:260,()=>this.wake(seat))
  this.fireworks(grand?11:7,2200)
 }
 private make(){
  const toon=(c:number)=>new THREE.MeshToonMaterial({color:c,gradientMap:this.ramp,emissive:c,emissiveIntensity:.34}),[a,b,m,dark,white]=[toon(0xffffff),toon(0xffffff),toon(0xffffff),new THREE.MeshToonMaterial({color:0x35202c,gradientMap:this.ramp}),toon(0xffffff)]
  const o=new THREE.Group(),head=new THREE.Group(),N=BODY,line=new THREE.MeshBasicMaterial({color:0x4a2436,side:THREE.BackSide})
  const many=(g:THREE.BufferGeometry,mat:THREE.Material)=>{const x=new THREE.InstancedMesh(g,mat,N);x.frustumCulled=false;o.add(x);return x}
  const scales=many(new THREE.SphereGeometry(.34,16,12),a),belly=many(new THREE.SphereGeometry(.29,12,9),b),fins=many(new THREE.ConeGeometry(.15,.44,5).translate(0,.42,0),m)
  const add=(g:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,sx=1,sy=sx,sz=sx,ink=true)=>{const e=new THREE.Mesh(g,mat);e.position.set(x,y,z);e.scale.set(sx,sy,sz);head.add(e);if(ink){const l=new THREE.Mesh(g,line);l.position.copy(e.position);l.scale.set(sx*1.1,sy*1.1,sz*1.1);e.userData.line=l;head.add(l)}return e}
  const ball=new THREE.SphereGeometry(.4,22,16),horn=new THREE.ConeGeometry(.07,.5,8).translate(0,.25,0)
  // A round, friendly face, looking along +z
  add(ball,a,0,0,0,1,.92,1);add(ball,b,0,-.1,.3,.72,.5,.72);for(const s of [-1,1]){add(ball,white,s*.2,.17,.22,.34,.4,.3);add(ball,dark,s*.21,.19,.33,.17,.24,.12,false);add(ball,white,s*.185,.235,.375,.06,.07,.04,false);add(ball,dark,s*.08,.02,.585,.05,.045,.04,false);const h=add(horn,m,s*.17,.3,-.1);h.rotation.set(-.5,0,-s*.42);(h.userData.line as THREE.Mesh).rotation.copy(h.rotation);const e=add(ball,m,s*.4,.08,-.16,.42,.2,.16);e.rotation.set(0,0,s*.5);(e.userData.line as THREE.Mesh).rotation.copy(e.rotation)}
  for(let i=0;i<7;i++){const t=i/6*Math.PI;add(ball,m,Math.cos(t)*.3,.05+Math.sin(t)*.22,-.32,.38,.38,.38,false)}
  for(const s of [-1,1]){const c=new THREE.CatmullRomCurve3([v(s*.22,-.04,.5),v(s*.5,.04,.62),v(s*.72,-.08,.3),v(s*.9,.1,0)]);head.add(new THREE.Mesh(new THREE.TubeGeometry(c,14,.022,6),m))}
  batch(head,new Set(),()=>null);head.scale.setScalar(1.75);o.add(head);o.visible=false;this.scene.add(o);const wake=new Ribbon(40);this.scene.add(wake.mesh)
  return this.dragon={o,head,scales,belly,fins,mats:[a,b,m,white],born:0,home:v(),wake}
 }
 private wake(seat:V){const d=this.dragon??this.make(),[a,b,m]=MAGIC[this.look].dragon;d.mats[0].color.set(a);d.mats[0].emissive.set(a);d.mats[1].color.set(b);d.mats[1].emissive.set(b);d.mats[2].color.set(m);d.mats[2].emissive.set(m);d.born=this.clock;d.home.copy(seat);d.o.visible=true}
 /** Where the dragon is: up out of the middle, twice round the table, and off into the sky. */
 private path(u:number,home:V){const a=Math.atan2(home.z,home.x)+u*Math.PI*4.3,grow=ease(clamp(u/.3)),off=clamp((u-.84)/.3),r=(.25+grow*2)*(1-off*.2);return v(Math.cos(a)*r,this.top+.35+Math.sin(u*Math.PI)*1.15+Math.sin(a*3)*.2+off*off*9,Math.sin(a)*r*.8-off*2.4)}
 private swim(cam:V){
  const d=this.dragon;if(!d?.o.visible)return
  const u=(this.clock-d.born)/3600,tail=.34;if(u>1.3+tail){d.o.visible=false;d.wake.hide();return}
  const o=new THREE.Object3D(),n=BODY,pts:V[]=[];let seen=0
  for(let i=0;i<n;i++){
   const w=u-(i+1)/n*tail;if(w<0)break
   const p=this.path(w,d.home),q=this.path(w+.004,d.home);o.position.copy(p);o.lookAt(q);const k=(i<4?.9:1)*(1-(i/n)**2.2*.82)*Math.min(1,w*26);o.scale.setScalar(Math.max(.001,k));o.updateMatrix();d.scales.setMatrixAt(i,o.matrix)
   o.translateY(-.07*k);o.translateZ(.03);o.updateMatrix();d.belly.setMatrixAt(i,o.matrix);o.translateY(.1*k);o.rotateX(-.55);o.scale.setScalar(i%2?.001:Math.max(.001,k));o.updateMatrix();d.fins.setMatrixAt(i,o.matrix);pts.push(p);seen++
  }
  for(const x of [d.scales,d.belly,d.fins]){x.count=seen;x.instanceMatrix.needsUpdate=true}
  const h=this.path(u,d.home);d.head.position.copy(h);d.head.lookAt(this.path(u+.01,d.home).lerp(cam,.1));d.head.visible=u>.004
  const m=MAGIC[this.look];d.wake.show(pts.slice(0,40),x=>.62*(1-x*.6),m.dragon[2],.5,cam,x=>1-x)
  for(let i=0;i<2;i++){const p=pts[Math.floor(Math.random()*pts.length)];if(p)this.spark(p,v((Math.random()-.5)*.9,-.2,(Math.random()-.5)*.9),m.colors[i],{size:.16,fade:.9,shape:i?m.bits:GLOW,fall:.6,spin:4})}
 }
 tick(now:number,cam:THREE.PerspectiveCamera,tall:number){
  // By the clock, so it takes as long on a slow device; only a long pause is skipped
  const ms=this.seen?Math.min(250,now-this.seen):16,dt=Math.min(ms,90)/1000;this.seen=now;this.clock+=ms
  if(this.jobs.length){const due=this.jobs.filter(j=>j.at<=this.clock);if(due.length){this.jobs=this.jobs.filter(j=>j.at>this.clock);for(const j of due)j.run()}}
  // A little of this table's own weather, always
  const m=MAGIC[this.look];this.drift-=dt;if(this.air&&this.drift<0&&this.sparks.length<MOST-160){this.drift=this.look==='garden'?.9:.42;const up=m.bits===BUBBLE||m.bits===GLOW;this.spark(v((Math.random()-.5)*6.8,up?this.top+.05:this.top+2.6,(Math.random()-.5)*6.4-(up?0:1)),v((Math.random()-.5)*.3,up?.3+Math.random()*.25:-.34,up?0:.24),m.colors[Math.floor(Math.random()*m.colors.length)],{size:m.bits===STAR?.13:.15+Math.random()*.1,fade:.15,shape:m.bits,drag:0,spin:1.2,sway:.7})}
  let n=0;this.sparks=this.sparks.filter(s=>s.life<1)
  for(const s of this.sparks){
   s.life+=dt*s.fade;s.v.y-=s.fall*dt;s.v.multiplyScalar(Math.max(0,1-s.drag*dt));s.p.addScaledVector(s.v,dt);if(s.sway)s.p.x+=Math.sin(s.life*14+s.turn)*s.sway*dt*.4;if(s.p.y<this.top+.03&&s.fall){s.p.y=this.top+.03;s.v.y=Math.abs(s.v.y)*.3}s.turn+=s.spin*dt
   const a=Math.min(1,s.life*9)*(1-clamp((s.life-.45)/.55)**1.4);this.at.set([s.p.x,s.p.y,s.p.z],n*3);this.tint.set([s.color.r,s.color.g,s.color.b,a],n*4);this.look2.set([s.size*(s.shape===GLOW?3.5:2.3),s.shape,s.turn],n*3);n++
  }
  const g=this.cloud.geometry;g.setDrawRange(0,n);for(const k of ['position','tint','look'])g.attributes[k].needsUpdate=true;(this.cloud.material as THREE.ShaderMaterial).uniforms.tall.value=tall
  for(const t of this.trails){if(t.k<=0){t.r.hide();t.id=-1;continue}t.r.show(t.pts,u=>.06+u*.34,t.color,t.k,cam.position);t.k-=dt*2.3;if(t.k<.85)t.pts.shift()}
  for(const b of this.bolts){if(b.life>=1){b.r.hide();continue}b.life+=dt*2.3;if(this.clock>b.next){b.next=this.clock+55;b.pts=Array.from({length:14},(_,i)=>{const u=i/13,j=Math.sin(u*Math.PI)*.42;return b.from.clone().lerp(b.to,u).add(v((Math.random()-.5)*j*2,0,(Math.random()-.5)*j))})}b.r.show(b.pts,u=>.34+.16*(1-u),b.color,(1-b.life)**.6*1.3,cam.position,()=>1)}
  for(const b of this.beams){b.o.visible=b.life<1;if(!b.o.visible)continue;b.life+=dt/b.long;const u=b.life,k=Math.min(1,u*7)*(1-clamp((u-.5)/.5)),w=b.wide*(.5+.5*ease(clamp(u*4)))*(1-.5*clamp((u-.6)/.4)),s=(b.o.material as THREE.ShaderMaterial).uniforms;b.o.scale.set(w,4.6*ease(clamp(u*3.4)),w);s.k.value=k;s.t.value=this.clock/1000}
  for(const s of this.shocks){s.o.visible=s.life<1;if(!s.o.visible)continue;s.life+=dt*s.pace;const u=clamp(s.life);s.o.scale.setScalar(s.size*(.12+.88*(1-(1-u)**3)));(s.o.material as THREE.ShaderMaterial).uniforms.k.value=(1-u)**1.3}
  this.poolOn+=((this.poolTo?1:0)-this.poolOn)*Math.min(1,dt*5);if(this.poolTo)this.poolAt.lerp(this.poolTo,Math.min(1,dt*6));this.pool.visible=this.poolOn>.02;if(this.pool.visible){const side=Math.abs(this.poolAt.x)>Math.abs(this.poolAt.z),k=1+Math.sin(this.clock/340)*.05;this.pool.position.x=this.poolAt.x;this.pool.position.z=this.poolAt.z;this.pool.scale.set((side?1.15:3.1)*k,1,(side?3.1:1.15)*k);(this.pool.material as THREE.ShaderMaterial).uniforms.k.value=this.poolOn*(.5+Math.sin(this.clock/340)*.08)}
  this.dim+=((this.clock<this.dimTill?this.dimTo:0)-this.dim)*Math.min(1,dt*6);this.shade.visible=this.dim>.01;(this.shade.material as THREE.MeshBasicMaterial).opacity=this.dim
  this.swim(cam.position);this.soar(cam.position)
 }
 /** A plain card down; and one that does something. */
 card(p:V,color:number,special:boolean){const q=p.clone().setY(this.top+.14);if(!special){this.ring(q,color,1.2,2.3);this.burst(q,[color,0xffffff],12,{out:2.6,up:1.3,size:.09,fade:2.1});return}this.night(520,.24);this.ring(q,color,2.5,1.5);this.ring(q,0xffffff,1.4,2.4);this.burst(q,[color,0xffffff],34,{out:3.8,up:2.9,size:.14,fade:1.15,shape:STAR});this.quake=Math.max(this.quake,.06)}
 /** Lightning on someone who has to pick up. */
 zap(p:V){this.night(900,.42);this.strike(p);this.later(110,()=>this.strike(p.clone().add(v(.25,0,.1)),0xffd34d))}
 /** The cannon, or a bubble that pops */
 blast(p:V,colors=[0xffd34d,0xff8a3d,0xff5a3d]){const q=p.clone().setY(this.top+.5);this.night(700,.3);this.ring(q,colors[1],3.4,1.5);this.burst(q,colors,58,{out:4.6,up:4,size:.2,fade:1.05});this.burst(q,[0xffffff],16,{out:5.6,up:3,size:.1,fade:1.5,shape:STAR});this.quake=Math.max(this.quake,.16)}
 /** A color is called: every color at once, and then that one */
 rainbow(p:V,to:number){this.night(1300,.34);const all=[0xff7d78,0xffcb3d,0x7ccf5a,0x55b4f0,0xb48cff];for(let i=0;i<70;i++)this.later(i*9,()=>{const a=i*.36,r=.3+i*.026;this.spark(v(p.x+Math.cos(a)*r,this.top+.2+i*.012,p.z+Math.sin(a)*r*.85),v(-Math.sin(a)*1.6,.9,Math.cos(a)*1.6),all[i%5],{size:.2,fade:1.15,shape:i%4?GLOW:STAR})});this.later(700,()=>{this.ring(p,to,3.6,1.2);this.pillar(p,to,.55,1.1);this.burst(p.clone().setY(this.top+.3),[to,0xffffff],36,{out:3.6,up:3,size:.16,fade:1})})}
 water(p:V,big:boolean){const q=p.clone().setY(this.top+.15);this.ring(q,0x8fe0ff,big?3:2);this.burst(q,[0xbff4ff,0x6fd6f0,0xffffff],big?40:22,{out:2.9,up:4.2,size:.17,shape:BUBBLE,fall:5,fade:.9})}
 sleepy(p:V){for(let i=0;i<16;i++)this.later(i*45,()=>this.spark(v(p.x+(Math.random()-.5)*1.2,p.y+Math.random()*.4,p.z+.2),v((Math.random()-.5)*.3,.55+Math.random()*.4,0),[0xc9c0ff,0xfff2a8][i%2],{size:.15,fade:.6,shape:STAR,spin:1}))}
 snow(p:V){for(let i=0;i<40;i++)this.later(i*14,()=>this.spark(v(p.x+(Math.random()-.5)*1.7,p.y+1.4,p.z+(Math.random()-.5)),v((Math.random()-.5)*.4,-1.1,0),i%3?0xffffff:0xbfe6ff,{size:.13+Math.random()*.1,fade:.6,sway:1.2,drag:.2}))}
 /** Something good for somebody: a small shower of light */
 glad(p:V,big=false){this.pillar(p,0xffe07a,big?.6:.34,big?1.5:1);for(let i=0;i<(big?40:18);i++)this.later(i*14,()=>this.spark(v(p.x+(Math.random()-.5)*(big?1.6:.9),p.y-.5+Math.random()*.4,p.z+(Math.random()-.5)*.6),v(0,1.5+Math.random()*1.4,0),[0xffe07a,0xffffff,0xffb0d4,0x8fdcff][i%4],{size:.15,fade:.9,shape:i%2?STAR:GLOW}))}
 /** A game is won: lights down, fireworks up, and the firebird. */
 triumph(p:V){this.night(4600,.5);this.ring(p,0xffe07a,4.4,1);this.glad(p,true);this.later(250,()=>this.fly());this.fireworks(7,500)}
 fireworks(n:number,from:number){for(let i=0;i<n;i++)this.later(from+i*300,()=>{const a=i*2.4,q=v(Math.cos(a)*2.3,this.top+2+(i%3)*.5,Math.sin(a)*1.7),c=[0xff8fa0,0xffe07a,0x8fdcff,0xa6e07a,0xc9b2ff][i%5];this.spark(q,v(),c,{size:.5,fade:3.6});for(let k=0;k<44;k++){const t=k*2.399,y=1-k/43*2,r=Math.sqrt(1-y*y);this.spark(q,v(Math.cos(t)*r*2.9,y*2.9,Math.sin(t)*r*2.9),k%4?c:0xffffff,{size:.15,fade:.85,fall:1.5,drag:2.1,shape:k%4?GLOW:STAR})}})}
 /** The firebird: round, friendly and on fire, with feathers that trail light. */
 private bird:{o:THREE.Group;head:THREE.Group;wings:THREE.Group[];tails:Ribbon[];was:V[][];born:number}|null=null
 private hatch(){
  const toon=(c:number)=>new THREE.MeshToonMaterial({color:c,gradientMap:this.ramp,emissive:c,emissiveIntensity:.42,side:THREE.DoubleSide}),red=toon(0xff6a3d),gold=toon(0xffc53d),cream=toon(0xfff0c4),dark=new THREE.MeshToonMaterial({color:0x35202c,gradientMap:this.ramp}),white=toon(0xffffff),ink=new THREE.MeshBasicMaterial({color:0x6a2436,side:THREE.BackSide})
  const o=new THREE.Group(),ball=new THREE.SphereGeometry(.5,22,16),add=(to:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,p:[number,number,number],s:[number,number,number],line=false)=>{const e=new THREE.Mesh(g,m);e.position.set(...p);e.scale.set(...s);to.add(e);if(line){const l=new THREE.Mesh(g,ink);l.position.copy(e.position);l.scale.set(s[0]*1.09,s[1]*1.09,s[2]*1.09);to.add(l)}return e}
  add(o,ball,red,[0,0,0],[.95,.85,1.35],true);add(o,ball,cream,[0,-.13,.2],[.68,.58,.95]);const head=new THREE.Group();head.position.set(0,.36,.66);o.add(head);add(head,ball,red,[0,0,0],[.96,.9,.9],true);add(head,ball,cream,[0,-.1,.2],[.66,.52,.52])
  for(const s of [-1,1]){add(head,ball,white,[s*.2,.1,.33],[.3,.37,.22]);add(head,ball,dark,[s*.21,.1,.41],[.17,.24,.1]);add(head,ball,white,[s*.185,.15,.455],[.055,.07,.04])}
  const beak=add(head,new THREE.ConeGeometry(.12,.28,10),gold,[0,-.07,.54],[1,1,1]);beak.rotation.x=Math.PI/2+.25
  const plume=(l:number,w:number)=>{const h=new THREE.Shape();h.moveTo(0,0);h.bezierCurveTo(w,l*.25,w,l*.75,0,l);h.bezierCurveTo(-w,l*.75,-w,l*.25,0,0);return new THREE.ShapeGeometry(h,10)}
  for(let i=0;i<3;i++){const c=add(head,plume(.62-.1*Math.abs(i-1),.11),gold,[(i-1)*.1,.36,-.1],[1,1,1]);c.rotation.set(-.55,0,(1-i)*.35)}
  // A wing: three rows of feathers, longest at the back
  const wings=[-1,1].map(s=>{const w=new THREE.Group();w.position.set(s*.36,.1,.1);[[red,1.9,.26,9],[gold,1.4,.2,8],[cream,.85,.15,7]].forEach(([m,l,wd,n],row)=>{for(let i=0;i<(n as number);i++){const u=i/((n as number)-1),f=new THREE.Mesh(plume((l as number)*(.55+.45*Math.sin(u*2.5+.3)),wd as number),m as THREE.Material);f.position.set(s*(.1+u*.95),.012*row+.004*i,.22-u*.12);f.rotation.set(-Math.PI/2,0,s*(-.2-u*1.25));f.rotation.order='YXZ';w.add(f)}});o.add(w);return w})
  batch(head,new Set(),()=>null);for(const w of wings)batch(w,new Set(),()=>null);batch(o,new Set<THREE.Object3D>([head,...wings]),()=>null);o.scale.setScalar(.92);o.visible=false;this.scene.add(o);const tails=Array.from({length:3},()=>{const r=new Ribbon(26);this.scene.add(r.mesh);return r});return this.bird={o,head,wings,tails,was:[[],[],[]],born:0}
 }
 /** Makes the big ones ahead of time, so the first win doesn't stutter. */
 warm(){if(!this.dragon&&!this.round)this.make();if(!this.bird)this.hatch()}
 fly(){const b=this.bird??this.hatch();b.born=this.clock;b.was=[[],[],[]];b.o.visible=true}
 private soar(cam:V){
  const b=this.bird;if(!b?.o.visible)return
  const u=(this.clock-b.born)/4200;if(u>1.12){b.o.visible=false;for(const t of b.tails)t.hide();return}
  // In from the far side, once round low over the table, and up into the sky
  const way=(k:number)=>{const a=-1.9+k*Math.PI*2.5,into=ease(clamp(k/.22)),off=clamp((k-.8)/.32),r=2.3+(1-into)*6;return v(Math.cos(a)*r*(1-off*.5),this.top+.85+(1-into)*3.4+Math.sin(k*9)*.25+off*off*8,Math.sin(a)*r*.72*(1-off*.5)-off*1.5)}
  const p=way(u),q=way(u+.01);b.o.position.copy(p);b.o.lookAt(q);b.o.rotateZ(.16);const flap=Math.sin(this.clock/105);b.wings.forEach((w,i)=>{w.rotation.z=(i?1:-1)*(.12+flap*.5)});b.o.position.y+=-flap*.07;b.head.rotation.set(0,0,0);b.o.updateMatrixWorld();{/* it looks up at you now and then */const eye=new THREE.Object3D();eye.position.copy(b.head.getWorldPosition(v()));eye.lookAt(cam);b.head.quaternion.slerp(b.o.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(eye.quaternion),.42+.2*Math.sin(this.clock/420))}b.o.updateMatrixWorld()
  b.tails.forEach((r,i)=>{const at=v((i-1)*.3,-.02,-.6).applyMatrix4(b.o.matrixWorld);b.was[i].push(at);if(b.was[i].length>26)b.was[i].shift();const pts=b.was[i].map((w,k,l)=>w.clone().add(v(Math.sin(k*.5+this.clock/160+i*2)*.1*(1-k/l.length),0,0)));r.show(pts,x=>.05+x*(i===1?.3:.22),i===1?0xffd34d:0xff7a3d,.7,cam,x=>.15+x*.85)})
  for(let i=0;i<3;i++)this.spark(p.clone().add(v((Math.random()-.5)*2,(Math.random()-.5)*.3,(Math.random()-.5)*.8)),v((Math.random()-.5)*.5,-.5,(Math.random()-.5)*.5),[0xffd34d,0xff8a3d,0xfff3c0][i],{size:.15,fade:1.1,fall:.5,shape:i?GLOW:STAR})
 }
 dispose(){for(const t of this.bird?.tails??[])t.dispose();for(const r of [...this.trails.map(t=>t.r),...this.bolts.map(b=>b.r),...(this.dragon?[this.dragon.wake]:[])])r.dispose()}
}
