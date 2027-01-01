import type {Phase} from './world'
import * as THREE from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {Pooled} from './batch'
import type {Kit} from './friends'
import {coat,lookOf} from './looks'
import {outfitFigure} from './outfits'
import {around,blade,surface,tone,type Paint} from './paint'

/** What the island (world.ts) and KONO's house (room.ts) are both made with: painted toon materials, brown ink
 * lines, blinking faces, floating hearts, and KONO itself. */
export type Vec={x:number;z:number}
export type Blinker={eyes:THREE.Object3D[];next:number;asleep?:boolean}
export type KonoFigure={group:THREE.Group;body:THREE.Group;paws:THREE.Object3D[];feet:THREE.Object3D[];cup:THREE.Object3D;at:Vec;yaw:number;step:number;y:number}

/** Bends a material's vertices down with distance from the point the camera looks at. */
export const bendUniform={value:new THREE.Vector3(0,0,0)}
export function bend<M extends THREE.Material>(m:M):M{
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
export const TOON=(()=>{const t=new THREE.DataTexture(new Uint8Array([150,150,150,255,210,210,210,255,255,255,255,255]),3,1);t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t})()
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
   mat4 place=modelMatrix;
   #ifdef USE_INSTANCING
   place=modelMatrix*instanceMatrix;
   #endif
   vec4 wp=place*vec4(transformed,1.0);
   wp.xyz+=normalize(mat3(place)*normal)*${pooled?'pen':w.toFixed(3)}*(.85+.5*sin(position.x*7.+position.y*5.)*sin(position.z*6.+position.y*9.));
   float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;
   wp.y-=(dz*dz+dx*dx)*uBend.z;
   vec4 mvPosition=viewMatrix*wp;mvPosition.xyz*=1.+${behind.toFixed(3)}/length(mvPosition.xyz);
   gl_Position=projectionMatrix*mvPosition;`)
 }
 m.customProgramCacheKey=()=>'ink'+(pooled?'*':w)+':'+behind
 return m
}

/** The light of the island at each time of day */
export const SKY:Record<Phase,{top:string;low:string;sun:number;sunI:number;hemi:number;fog:string;glow:number}>={
 morning:{top:'#9fd0ff',low:'#fff0dc',sun:0xfff1dc,sunI:2.4,hemi:1.5,fog:'#f9e8d8',glow:0},
 afternoon:{top:'#7cc2ff',low:'#e2f3ff',sun:0xfffaf0,sunI:2.7,hemi:1.6,fog:'#dcefff',glow:0},
 evening:{top:'#6a6fc4',low:'#ffc59a',sun:0xffb27a,sunI:1.9,hemi:1.1,fog:'#f0b99c',glow:.7},
 night:{top:'#141c4a',low:'#3a4690',sun:0xb8c8ff,sunI:1.05,hemi:.95,fog:'#28336f',glow:1},
}

export class Studio{
 protected scene=new THREE.Scene()
 protected mats=new Map<string,THREE.Material>()
 /** Outline weight for what's being built: thinner on the little figures */
 protected inkW=.04
 protected blinkers:Blinker[]=[]
 private hearts:{o:THREE.Mesh;life:number}[]=[]
 private heartTex:THREE.CanvasTexture|null=null
 private zTex:THREE.CanvasTexture|null=null
 protected kit:Kit={mesh:(geo,c,o)=>this.mesh(geo,c,o),clump:(l,c,w,into)=>this.clump(l,c,w,into),face:(o,y,z,gap,r,cheeks)=>this.face(o,y,z,gap,r,cheeks)}

 protected soft(color:number,opts:{flat?:boolean;glow?:number;map?:THREE.Texture;paint?:Paint}={}){
  const key=color+':'+(opts.paint??'')+':'+(opts.glow??0)+':'+(opts.map?.uuid??'')
  let m=this.mats.get(key) as THREE.MeshToonMaterial|undefined
  if(!m){m=bend(new THREE.MeshToonMaterial({color:opts.paint||opts.map?0xffffff:color,map:opts.map??(opts.paint?surface(opts.paint,color):null),gradientMap:TOON,emissive:opts.glow?color:0x000000,emissiveIntensity:opts.glow??0}));m.shadowSide=THREE.FrontSide;this.mats.set(key,m)}
  return m
 }
 protected inkFor(color:number,w:number,behind=0){
  const key='ink:'+color+':'+w+':'+behind;let m=this.mats.get(key);if(!m){m=ink(color,w,behind);this.mats.set(key,m)}return m
 }
 protected mesh(geo:THREE.BufferGeometry,color:number,opts:{flat?:boolean;glow?:number;map?:THREE.Texture;shadow?:boolean;ink?:number|false;paint?:Paint;behind?:number}={}){
  // Faceted pieces (rocks, the roof): every face gets its own normal
  if(opts.flat){geo=geo.index?geo.toNonIndexed():geo;geo.computeVertexNormals()}
  const m=new THREE.Mesh(geo,this.soft(color,opts));m.castShadow=opts.shadow!==false;m.receiveShadow=true
  const w=opts.ink??(opts.shadow===false?false:this.inkW)
  if(w){const line=new THREE.Mesh(geo,this.inkFor(color,w,opts.behind));line.castShadow=false;m.add(line)}
  return m
 }
 /** Big glossy eyes with two shines and rosy cheeks; they blink now and then. */
 protected face(g:THREE.Object3D,y:number,z:number,gap:number,r:number,cheeks=true){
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
 protected pool=(m:THREE.Material):Pooled|null=>{
  const pen=m.userData as {pen?:THREE.Color;w?:number;behind?:number}
  if(pen.pen){const key='pens:'+pen.behind;let one=this.mats.get(key);if(!one){one=ink(0,0,pen.behind??0,true);this.mats.set(key,one)}return {material:one,color:pen.pen,pen:pen.w}}
  if(m instanceof THREE.MeshToonMaterial&&!m.map&&!m.emissive.getHex()){let one=this.mats.get('paints');if(!one){one=bend(new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true,gradientMap:TOON}));one.shadowSide=THREE.FrontSide;this.mats.set('paints',one)}return {material:one,color:m.color}}
  return null
 }
 /** Many small strokes as one mesh. */
 protected clump(list:THREE.BufferGeometry[],color:number,ink:number|false,into:THREE.Object3D=this.scene){
  if(!list.length)return
  const m=this.mesh(mergeGeometries(list),color,{ink});m.castShadow=false;into.add(m);for(const g of list)g.dispose()
 }
 protected zed(x:number,y:number,z:number){
  if(!this.zTex){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!;g.font='900 50px ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=11;g.strokeStyle='#fffaf0';g.strokeText('z',32,30);g.fillStyle='#6f83c4';g.fillText('z',32,30);this.zTex=new THREE.CanvasTexture(c);this.zTex.colorSpace=THREE.SRGBColorSpace}
  this.float(this.zTex,x,y,z,.38)
 }
 protected float(map:THREE.Texture,x:number,y:number,z:number,size:number,wait=0){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),bend(new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false})))
  m.position.set(x,y,z);m.renderOrder=3;this.scene.add(m);m.scale.setScalar(0);this.hearts.push({o:m,life:-wait})
 }
 protected heartAt(x:number,y:number,z:number,wait=0){
  if(!this.heartTex){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!
   g.translate(32,34);g.beginPath();g.moveTo(0,18);g.bezierCurveTo(-30,-2,-18,-28,0,-12);g.bezierCurveTo(18,-28,30,-2,0,18);g.closePath()
   g.lineWidth=6;g.strokeStyle='#fff';g.stroke();g.fillStyle='#ff6f91';g.fill();g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.ellipse(-9,-8,4,6,-.6,0,7);g.fill()
   this.heartTex=new THREE.CanvasTexture(c);this.heartTex.colorSpace=THREE.SRGBColorSpace}
  this.float(this.heartTex,x,y,z,.5,wait)
 }
 private puffs:{o:THREE.Mesh;life:number;x:number;z:number}[]=[]
 /** A little puff of dust (or snow), drifting `x`, `z`. */
 protected puff(at:THREE.Vector3,color:number,x=0,z=0){
  const p=this.puffs.find(f=>f.life>=1)??(()=>{const o=new THREE.Mesh(new THREE.IcosahedronGeometry(.12,1),bend(new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false})));this.scene.add(o);const f={o,life:1,x:0,z:0};this.puffs.push(f);return f})()
  p.life=0;p.x=x;p.z=z;p.o.position.copy(at)
 }
 protected tickPuffs(dt:number){
  for(const p of this.puffs){if(p.life>=1){p.o.visible=false;continue}p.life=Math.min(1,p.life+dt*2.4);p.o.visible=true;p.o.scale.setScalar(.6+p.life*1.2);p.o.position.x+=p.x*dt*(1-p.life);p.o.position.z+=p.z*dt*(1-p.life);p.o.position.y+=dt*.25;(p.o.material as THREE.MeshBasicMaterial).opacity=.75*(1-p.life)}
 }
 /** Hearts and z's float up and fade. */
 protected tickFloats(dt:number,camera:THREE.Camera){
  for(const h of this.hearts){h.life+=dt;if(h.life<0)continue;h.o.position.y+=dt*.5;h.o.scale.setScalar(Math.min(1,h.life*5));(h.o.material as THREE.MeshBasicMaterial).opacity=Math.max(0,1-Math.max(0,h.life-1)*1.5);h.o.quaternion.copy(camera.quaternion)}
  this.hearts=this.hearts.filter(h=>{if(h.life<2)return true;this.scene.remove(h.o);h.o.geometry.dispose();(h.o.material as THREE.Material).dispose();return false})
 }
 /** `glad`: KONO (the first to have been given a face) smiles with its eyes shut. */
 protected tickBlinks(now:number,glad:boolean){
  for(const b of this.blinkers){const left=b.next-now,shut=left<0&&left>-130||(b===this.blinkers[0]&&glad)||!!b.asleep;for(const e of b.eyes)e.scale.y=(e.userData.sy as number)*(shut?.12:1);if(left<=-130)b.next=now+2200+Math.random()*3800}
 }
 protected clearAway(root:THREE.Object3D){
  root.traverse(obj=>{const m=obj as THREE.Mesh;m.geometry?.dispose?.();const mats=Array.isArray(m.material)?m.material:m.material?[m.material]:[];for(const mat of mats){for(const v of Object.values(mat))if(v instanceof THREE.Texture&&v!==TOON)v.dispose();mat.dispose()}})
 }

 /** KONO, a round furry puff in its own colour (`look`, store/konoLooks) and whatever it's wearing. */
 protected buildKono(look:string|null,outfit:string|null,night:boolean):KonoFigure{
  const paws:THREE.Object3D[]=[],feet:THREE.Object3D[]=[],L=lookOf(look),cream=L.fur,was=this.inkW;let v=31;const rnd=()=>{v=(v*16807)%2147483647;return v/2147483647}
  // KONO keeps its own colour after dark
  const group=new THREE.Group(),body=new THREE.Group(),paint={map:coat(look),glow:night?(look==='starry'?.3:.16):0}
  this.inkW=.026
  const ball=this.mesh(new THREE.SphereGeometry(.52,32,22),cream,{...paint,behind:.5});ball.scale.set(1.04,.92,1);ball.position.y=.52;body.add(ball)
  // Shaggy fur all round (never over its face), a little peak on top, and a paw at each side
  const tufts:THREE.BufferGeometry[]=[],mid=new THREE.Vector3(0,.52,0)
  // What it wears lies on the fur, so the tufts underneath are left out
  const worn=outfit??'',under=(d:THREE.Vector3)=>worn==='ghost'?d.y>-.45:worn==='frankenstein'?d.y>.5:/beanie|chef|gradcap|crown|partyhat|sunhat|wizard|witch/.test(worn)?d.y>(worn==='partyhat'?.72:.48):/band|ears|muffs/.test(worn)?d.y>-.1&&Math.abs(d.z)<.26:false
  // Each tuft takes its colour from the coat where it grows
  const dyed=(b:THREE.BufferGeometry,d:THREE.Vector3)=>{const uv=b.attributes.uv,u=(Math.atan2(d.z,-d.x)/(Math.PI*2)+1)%1,h=1-Math.acos(Math.max(-1,Math.min(1,d.y)))/Math.PI;for(let i=0;i<uv.count;i++)uv.setXY(i,u+(uv.getX(i)-.5)*.02,h+(uv.getY(i)-.5)*.03);return b}
  for(const d of around(150)){if(under(d)||d.y<-.52||d.z>.45&&Math.abs(d.x)<.8&&d.y<.78)continue
   tufts.push(dyed(blade(mid.clone().add(new THREE.Vector3(d.x*.5,d.y*.44,d.z*.48)),d.clone().add(new THREE.Vector3((rnd()-.5)*.3,d.y>.8?.1:-.55,0)),d,.15+rnd()*.05,.06,.8),d))}
  const bare=!worn||/^(bow|flowers)$/.test(worn)
  if(bare)for(const [x,l] of [[-.055,.17],[.01,.25],[.07,.16]] as const)tufts.push(dyed(blade(new THREE.Vector3(x,.96,0),new THREE.Vector3(x*4+.1,1,.1),new THREE.Vector3(0,1,.4),l,.06,.9),new THREE.Vector3(x*.3,.95,.05).normalize()))
  body.add(this.mesh(mergeGeometries(tufts),cream,{...paint,ink:.03,behind:.5}));for(const g of tufts)g.dispose()
  const pawFur=look==='rainbow'?0xb5ecdf:cream
  for(const px of [-1,1]){const paw=this.mesh(new THREE.SphereGeometry(.135,16,12),tone(pawFur,look==='starry'?.05:.1).getHex(),{ink:.018,glow:paint.glow});paw.scale.set(.9,1.05,.95);paw.position.set(px*.5,.4,.2);body.add(paw);paws.push(paw)}
  this.face(body,.6,.475,.19,.088)
  for(const mx of [-1,1]){const lip=this.mesh(new THREE.TorusGeometry(.036,.012,6,12,Math.PI),look==='starry'?0xfff4da:0x2a2228,{shadow:false});lip.rotation.z=Math.PI;lip.position.set(mx*.036,.5,.515);body.add(lip)}
  for(const fx of [-.2,.2]){const f=this.mesh(new THREE.SphereGeometry(.13,14,10),0xf2a93a);f.scale.set(1.15,.55,1.35);f.position.set(fx,.06,.14);body.add(f);feet.push(f)}
  // What some forms carry: a sprout, a cherry, reading glasses pushed up, a heart or a star on the tummy
  if(bare&&L.top==='sprout')this.clump([-1,1].map(sx=>blade(new THREE.Vector3(0,1.08,0),new THREE.Vector3(sx,.75,.1),new THREE.Vector3(0,1,.3),.26,.075)),0x5fae5c,.014,body)
  if(bare&&L.top==='cherry'){const b=this.mesh(new THREE.SphereGeometry(.105,14,10),0xd93a4a,{ink:.018});b.position.set(0,1.12,0);body.add(b);const st=this.mesh(new THREE.CylinderGeometry(.01,.013,.14,6),0x6f8a3c,{ink:false});st.position.set(.03,1.26,0);st.rotation.z=-.4;body.add(st)}
  if(bare&&L.top==='glasses')for(const sx of [-1,1]){const ring=this.mesh(new THREE.TorusGeometry(.085,.018,8,22),0x3d3550,{ink:false});ring.position.set(sx*.105,.97,.27);ring.rotation.x=-.75;body.add(ring)}
  if(L.belly){const sh=new THREE.Shape();if(L.belly==='heart'){sh.moveTo(0,-.085);sh.bezierCurveTo(-.14,.015,-.085,.12,0,.055);sh.bezierCurveTo(.085,.12,.14,.015,0,-.085)}else for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,q=i%2?.045:.095;if(i)sh.lineTo(Math.cos(a)*q,Math.sin(a)*q);else sh.moveTo(Math.cos(a)*q,Math.sin(a)*q)}
   const m=this.mesh(new THREE.ExtrudeGeometry(sh,{depth:.02,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2}),L.belly==='heart'?0xf0708f:0xffd152,{ink:.012,shadow:false});m.position.set(0,.33,.475);m.rotation.x=.38;body.add(m)}
  const cup=new THREE.Group(),mug=this.mesh(new THREE.CylinderGeometry(.095,.075,.14,16),0xfffdf6,{ink:.016});cup.add(mug);const dot=this.mesh(new THREE.SphereGeometry(.026,8,6),0xe2574c,{ink:false,shadow:false});dot.position.z=.085;cup.add(dot);const tea=this.mesh(new THREE.CylinderGeometry(.08,.08,.01,14),0xc98a4c,{ink:false,shadow:false});tea.position.y=.068;cup.add(tea);cup.position.set(0,.33,.62);cup.visible=false;body.add(cup)
  if(outfit)body.add(outfitFigure(outfit,this.kit))
  group.add(body);this.scene.add(group);this.inkW=was
  return {group,body,paws,feet,cup,at:{x:0,z:1.5},yaw:0,step:0,y:0}
 }
}
