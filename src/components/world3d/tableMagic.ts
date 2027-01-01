import * as THREE from 'three'
import type {LookId} from '../mahjongLook'

/** What mahjong's moves look like: light that trails a thrown tile, sparks where it lands, a show for each call, and a
 * dragon of light when somebody wins. Everything is made once; what isn't in use isn't drawn. Each table has colors and
 * small things of its own (petals, bubbles, leaves, honey sparks or stars), which also drift over it when it's quiet. */
type V=THREE.Vector3
const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z)
/** The shapes a spark can have */
const GLOW=0,STAR=1,PETAL=2,LEAF=3,BUBBLE=4
type Shape=typeof GLOW|typeof STAR|typeof PETAL|typeof LEAF|typeof BUBBLE
type Spark={p:V;v:V;life:number;fade:number;size:number;color:THREE.Color;shape:Shape;fall:number;drag:number;turn:number;spin:number;sway:number}
const MOST=620,/** How many pieces a dragon is made of */BODY=58
export const MAGIC:Record<LookId,{bits:Shape;colors:number[];/** The dragon: body, belly and mane */dragon:[number,number,number]}>={
 garden:{bits:LEAF,colors:[0x8fe07a,0x4fc07a,0xffe07a],dragon:[0x3fc07f,0xfff0b0,0xffc53d]},
 sakura:{bits:PETAL,colors:[0xffd0e2,0xff9dc4,0xffffff],dragon:[0xff8fbb,0xfff0f6,0xffffff]},
 tide:{bits:BUBBLE,colors:[0xbff4ff,0x6fd6f0,0xffffff],dragon:[0x3fb0e6,0xe6fbff,0xffb08a]},
 honey:{bits:GLOW,colors:[0xffd34d,0xffa52e,0xfff3c0],dragon:[0xffb52e,0xfff3c0,0x9a5a1c]},
 night:{bits:STAR,colors:[0xfff2a8,0xc9c0ff,0xffffff],dragon:[0x8d7bff,0xe9e4ff,0xffe79a]},
}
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
 private seen=0
 /** How hard the table should shake now (taken by the table) */
 quake=0
 private scene:THREE.Scene
 private top:number
 private ramp:THREE.Texture
 constructor(scene:THREE.Scene,top:number,ramp:THREE.Texture){
  this.scene=scene;this.top=top;this.ramp=ramp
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
     else m=smoothstep(.95,.6,r);
     vec3 c=t.rgb*(.9+.14*p.y);gl_FragColor=vec4(c*m*t.a,m*t.a);
    }`}))
  this.cloud.frustumCulled=false;this.cloud.renderOrder=7;scene.add(this.cloud)
  this.shade=new THREE.Mesh(new THREE.PlaneGeometry(60,60).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x140a33,transparent:true,opacity:0,depthWrite:false}));this.shade.position.y=top+.012;this.shade.renderOrder=3;this.shade.visible=false;scene.add(this.shade)
  for(const t of this.trails)scene.add(t.r.mesh);for(const b of this.bolts)scene.add(b.r.mesh);for(const b of this.beams)scene.add(b.o);for(const s of this.shocks)scene.add(s.o)
 }
 /** Everything here that moves (the table joins what doesn't into one piece). */
 get parts():THREE.Object3D[]{return [this.cloud,this.shade,...this.trails.map(t=>t.r.mesh),...this.bolts.map(b=>b.r.mesh),...this.beams.map(b=>b.o),...this.shocks.map(s=>s.o)]}
 dress(look:LookId){this.look=look;this.sparks=[]}
 get busy(){return this.jobs.length>0||this.sparks.some(s=>s.fade>.3)||this.trails.some(t=>t.k>0)||this.bolts.some(b=>b.life<1)||this.beams.some(b=>b.life<1)||this.shocks.some(s=>s.life<1)||!!this.dragon?.o.visible||this.dim>.01}
 private beam(){const o=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,28,1,true).translate(0,.5,0),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{c:{value:new THREE.Color()},k:{value:0},t:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float k,t;varying vec2 u;void main(){float s=.62+.38*sin(u.x*50.+sin(u.y*5.-t*7.)*2.),a=pow(1.-u.y,1.5)*s*k;gl_FragColor=vec4(mix(c,vec3(1.),pow(1.-u.y,5.)*.7)*a,a*.35);}'}));o.visible=false;o.renderOrder=5;o.frustumCulled=false;return o}
 private shock(){const o=new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{c:{value:new THREE.Color()},k:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float k;varying vec2 u;void main(){float r=length(u),w=.05+.16*k,a=smoothstep(w,0.,abs(r-.82))*k+smoothstep(.82,.2,.82-r+.2)*step(r,.82)*.16*k;gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(w*.4,0.,abs(r-.82))*.8)*a,a*.5);}'}));o.visible=false;o.renderOrder=4;o.frustumCulled=false;return o}
 private later(ms:number,run:()=>void){this.jobs.push({at:this.clock+ms,run})}
 private spark(p:V,speed:V,color:number,{size=.12,fade=1,shape=GLOW as Shape,fall=0,drag=1.2,spin=0,sway=0}={}){const s:Spark={p:p.clone(),v:speed,life:0,fade,size,color:new THREE.Color(color),shape,fall,drag,turn:Math.random()*6.3,spin,sway};if(this.sparks.length<MOST)this.sparks.push(s);else this.sparks[Math.floor(Math.random()*MOST)]=s}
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
 /** Down it comes. */
 land(p:V,color:number){const m=MAGIC[this.look],q=p.clone().setY(this.top+.12);this.ring(q,color,1.25,2);this.burst(q,[color,0xffffff],20,{out:3,up:1.5,size:.1,fade:1.9});this.burst(q,m.colors,11,{out:1.9,up:2.2,size:.2,fade:.85,shape:m.bits,fall:2.2,drag:2})}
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
 flower(p:V){const q=p.clone().setY(this.top+.3);this.ring(q,0xffb0d4,1.7);this.pillar(q,0xffb9da,.34,1.3);for(let i=0;i<34;i++)this.later(i*16,()=>this.spark(q.clone().add(v((Math.random()-.5)*.5,.2,(Math.random()-.5)*.4)),v((Math.random()-.5)*2.4,1.6+Math.random()*1.9,(Math.random()-.5)*2.4),[0xffb0d4,0xffe07a,0xffffff,0xff8fbb][i%4],{size:.22,shape:PETAL,fade:.55,fall:1.6,drag:1.6,spin:5,sway:1}))}
 /** One tile away. */
 ready(p:V){this.night(900,.3);this.ring(p,0xffd34d,2.4);for(let i=0;i<30;i++)this.later(i*20,()=>this.spark(v(p.x+(i/29-.5)*5,this.top+.1,p.z+.5),v(0,2.2+Math.random(),0),i%2?0xffe07a:0xff9f43,{size:.18,fade:1.1,shape:i%3?GLOW:STAR}))}
 /** Won with somebody else's tile: lightning finds it. Won with their own: the dragon wakes. Either way it comes. */
 win(seat:V,tile:V|null){
  this.night(4300,.6)
  if(tile)[0,170,340].forEach((ms,i)=>this.later(ms,()=>this.strike(tile.clone().add(v((i-1)*.12,0,0)),0xbfe6ff)))
  else{this.pillar(v(),0xffe07a,.9,1.6);this.ring(v(),0xffe07a,4.5,1)}
  this.later(tile?620:260,()=>this.wake(seat))
  for(let i=0;i<7;i++)this.later(2200+i*260,()=>{const a=i*2.4,q=v(Math.cos(a)*2.3,this.top+2+(i%3)*.5,Math.sin(a)*1.7),c=[0xff8fa0,0xffe07a,0x8fdcff,0xa6e07a,0xc9b2ff][i%5];this.spark(q,v(),0xffffff,{size:1.2,fade:3.4});for(let k=0;k<44;k++){const t=k*2.399,y=1-k/43*2,r=Math.sqrt(1-y*y);this.spark(q,v(Math.cos(t)*r*2.9,y*2.9,Math.sin(t)*r*2.9),k%4?c:0xffffff,{size:.15,fade:.85,fall:1.5,drag:2.1,shape:k%4?GLOW:STAR})}})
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
  head.scale.setScalar(1.75);o.add(head);o.visible=false;this.scene.add(o);const wake=new Ribbon(40);this.scene.add(wake.mesh)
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
  const m=MAGIC[this.look];this.drift-=dt;if(this.drift<0&&this.sparks.length<MOST-160){this.drift=this.look==='garden'?.9:.42;const up=m.bits===BUBBLE||m.bits===GLOW;this.spark(v((Math.random()-.5)*6.8,up?this.top+.05:this.top+2.6,(Math.random()-.5)*6.4-(up?0:1)),v((Math.random()-.5)*.3,up?.3+Math.random()*.25:-.34,up?0:.24),m.colors[Math.floor(Math.random()*m.colors.length)],{size:m.bits===STAR?.13:.15+Math.random()*.1,fade:.15,shape:m.bits,drag:0,spin:1.2,sway:.7})}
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
  this.dim+=((this.clock<this.dimTill?this.dimTo:0)-this.dim)*Math.min(1,dt*6);this.shade.visible=this.dim>.01;(this.shade.material as THREE.MeshBasicMaterial).opacity=this.dim
  this.swim(cam.position)
 }
 dispose(){for(const r of [...this.trails.map(t=>t.r),...this.bolts.map(b=>b.r),...(this.dragon?[this.dragon.wake]:[])])r.dispose()}
}
