import * as THREE from 'three'
import type {Kit} from './friends'
import {around,blade,tone} from './paint'
import {bendUniform,type Vec} from './studio'

/** What every island is made of, KONO's own and the Lantern Isles alike: rounded cliffs with a finely divided top,
 * grass spilling over the edge, leafy trees and layered pines. */
export function scenery({kit,scene:s,winter,small,rnd,turf,grass}:{kit:Kit;scene:THREE.Object3D;winter:boolean;/** A small screen gets fewer strokes */small:boolean;rnd:()=>number;/** Three greens, dark to light */turf:readonly number[];/** Tops made of this get a soft lip */grass:THREE.Material}){
  const shape=(pts:Vec[])=>new THREE.Shape(pts.map(p=>new THREE.Vector2(p.x,-p.z))),bark=0xa87048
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
  // Grass (or a lip of snow) spills over every edge
  const spill=(pts:Vec[],c:Vec,out:number,y:number,every:number)=>{
   const dark:THREE.BufferGeometry[]=[],mid:THREE.BufferGeometry[]=[],light:THREE.BufferGeometry[]=[]
   pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length],n=Math.max(1,Math.round(Math.hypot(q.x-p.x,q.z-p.z)/every))
    for(let j=0;j<n;j++){const x=p.x+(q.x-p.x)*j/n,z=p.z+(q.z-p.z)*j/n,o=new THREE.Vector3(x-c.x,0,z-c.z).normalize(),side=new THREE.Vector3(-o.z,0,o.x)
     if(winter){if(j%2)continue;light.push(new THREE.SphereGeometry(1,8,6).scale(.24+rnd()*.12,.13+rnd()*.06,.24+rnd()*.1).translate(x+o.x*out*.72,y-.12,z+o.z*out*.72));continue}
     for(const [list,back,len] of [[dark,out*.96,.4],[mid,out*.72,.34],[light,out*.4,.26]] as const)
      list.push(blade(new THREE.Vector3(x+o.x*back,y-(list===dark?.2:list===mid?.09:.0),z+o.z*back),o.clone().multiplyScalar(list===light?1.1:.7).add(new THREE.Vector3(0,list===light?.25:-1,0)).addScaledVector(side,(rnd()-.5)*.9),new THREE.Vector3(o.x*.4,1,o.z*.4),len*(.7+rnd()*.7),.075+rnd()*.04))}})
   kit.clump(dark,turf[0],.02,s);kit.clump(mid,turf[1],false,s);kit.clump(light,winter?0xfbfcff:turf[2],winter?.03:false,s)
  }
  /** Leaves laid over the canopy's puffs like brush dabs: deeper below, sunny (or snowy) on top */
  const foliage=(t:THREE.Object3D,puffs:readonly (readonly number[])[],size:number,leaf:number)=>{
   const lists=[-.24,0,.34].map(()=>[] as THREE.BufferGeometry[]),snow:THREE.BufferGeometry[]=[],mid=new THREE.Vector3(0,puffs[0][1]*size,0)
   for(const [dx,dy,dz,r] of puffs){const c=new THREE.Vector3(dx,dy,dz).multiplyScalar(size)
    for(const d of around(Math.round((small?95:150)*r))){const p=c.clone().addScaledVector(d,r*size*.95)
     if(puffs.some(q=>q[0]!==dx&&p.distanceTo(new THREE.Vector3(q[0],q[1],q[2]).multiplyScalar(size))<q[3]*size*.86))continue
     const up=p.clone().sub(mid).normalize().lerp(d,.45),dir=d.clone().multiplyScalar(.5).add(new THREE.Vector3((rnd()-.5)*1.1,-.75,(rnd()-.5)*1.1)),lit=up.y*.8+up.z*.25+(rnd()-.5)*.5
     const b=blade(p,dir,up,(.24+rnd()*.12)*size,(.085+rnd()*.03)*size)
     if(winter&&up.y>.2+rnd()*.25)snow.push(b);else lists[lit>.42?2:lit>-.05?1:0].push(b)}}
   lists.forEach((l,i)=>kit.clump(l,tone(leaf,[-.24,0,.34][i]).getHex(),i===2?false:.018,t));kit.clump(snow,0xfbfcff,.018,t)
  }
  const roundTree=(size:number,leaf:number,kind:'apple'|'peach'|'plain'='apple')=>{
   const t=new THREE.Group()
   const trunk=kit.mesh(new THREE.CylinderGeometry(.15*size,.27*size,1.15*size,12),bark,{paint:'wood'});trunk.position.y=.55*size;t.add(trunk)
   for(const a of [.4,2.4,4.6]){const root=kit.mesh(new THREE.SphereGeometry(.13*size,10,8),bark,{paint:'wood'});root.scale.set(1.5,.7,1);root.rotation.y=-a;root.position.set(Math.cos(a)*.24*size,.05,Math.sin(a)*.24*size);t.add(root)}
   const puffs=[[0,1.55,0,.8],[-.5,1.27,.15,.56],[.53,1.32,-.1,.58],[.06,2.02,.05,.55]] as const
   for(const [dx,dy,dz,r] of puffs){const b=kit.mesh(new THREE.IcosahedronGeometry(r*size*.97,3),tone(leaf,-.2).getHex(),{paint:'leaf'});b.position.set(dx*size,dy*size,dz*size);t.add(b)}
   foliage(t,puffs,size,leaf)
   // Fruit on the trees (not in winter): shake a tree to bring it down
   {const fruit:THREE.Group[]=[]
    if(!winter&&kind!=='plain')for(const [fx,fy,fz] of [[-.45,1.12,.76],[.42,1.36,.78],[.05,1.82,.72]] as const){const f=new THREE.Group()
     const ball=kit.mesh(new THREE.SphereGeometry(.15,16,12),kind==='peach'?0xf7a57c:0xe2574c,{ink:.02});ball.position.y=.15;f.add(ball)
     const shine=kit.mesh(new THREE.SphereGeometry(.035,8,6),0xfff4d8,{shadow:false});shine.position.set(-.06,.21,.12);f.add(shine)
     const leafy=kit.mesh(new THREE.SphereGeometry(.06,8,6),0x7da446,{ink:.012});leafy.scale.set(1.6,.5,.8);leafy.position.set(.06,.31,0);f.add(leafy)
     f.position.set(fx*size,fy*size-.15,fz*size);t.add(f);fruit.push(f)}
    return {o:t,fruit}}
  }
  const pine=(size:number,/** Dressed up, and how brightly it shines */xmas:number|null=null)=>{
   const t=new THREE.Group(),needle=0x5c9a5e
   const trunk=kit.mesh(new THREE.CylinderGeometry(.14*size,.2*size,.6*size,10),bark,{paint:'wood'});trunk.position.y=.3*size;t.add(trunk)
   const lists=[-.24,0,.26].map(()=>[] as THREE.BufferGeometry[]),snow:THREE.BufferGeometry[]=[]
   for(const [r,h,yy] of [[1,1.3,.95],[.78,1.1,1.6],[.54,.9,2.2]] as const){
    const cone=kit.mesh(new THREE.ConeGeometry(r*size*.86,h*size*.96,16),tone(needle,-.22).getHex(),{paint:'leaf'});cone.position.y=yy*size;t.add(cone)
    // Boughs in rows down each tier, the lowest hanging free
    for(let row=0;row<4;row++){const f=.3+row*.22,rr=r*size*.86*f,yr=(yy+h*.48-h*.96*f)*size,n=Math.max(5,Math.round(rr*(small?15:21)))
     for(let i=0;i<n;i++){const a=(i+(row%2)*.5+rnd()*.3)/n*Math.PI*2,o=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),up=o.clone().setY(.75)
      const b=blade(new THREE.Vector3(o.x*rr,yr,o.z*rr),o.clone().setY(-.85),up,(.3+rnd()*.1)*size,(.1+rnd()*.03)*size)
      if(winter&&row<3&&rnd()<.62-row*.13)snow.push(b);else lists[row===3?0:rnd()<.45?2:1].push(b)}}
   }
   lists.forEach((l,i)=>kit.clump(l,tone(needle,[-.24,0,.26][i]).getHex(),i===2?false:.018,t));kit.clump(snow,0xfbfcff,.018,t)
   if(xmas!==null){const baubles=[0xe2574c,0xf2c14e,0x7fb0e0]
    for(let i=0;i<14;i++){const lv=[[.95,.6],[.74,1.3],[.5,1.98]][i%3],a=i*2.4;const b=kit.mesh(new THREE.SphereGeometry(.085*size,12,8),baubles[i%3],{ink:.016,glow:xmas*.5});b.position.set(Math.cos(a)*lv[0]*size,lv[1]*size,Math.sin(a)*lv[0]*size);t.add(b)}
    const pts=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,q=(i%2?.13:.29)*size;if(i)pts.lineTo(Math.cos(a)*q,Math.sin(a)*q);else pts.moveTo(Math.cos(a)*q,Math.sin(a)*q)}
    const star=kit.mesh(new THREE.ExtrudeGeometry(pts,{depth:.08,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2}),0xffd15a,{glow:.35,ink:.022});star.position.set(0,2.92*size,-.04);t.add(star)}
   return t
  }
  return {slab,spill,foliage,roundTree,pine}
}

/** The sea round any handful of islands: soft shallows, a surf line and brush-drawn ripples, as round KONO's own.
 * Each island is a middle and how far its beach reaches, all the way round. */
export function seaRound(lands:{c:Vec;r:number[]}[],o:{deep:number;shallow:number;fog:string}){
 const n=lands[0].r.length,rows=lands.length,data=new Float32Array(n*rows*4);lands.forEach((l,k)=>l.r.forEach((v,i)=>{data[(k*n+i)*4]=v}))
 const map=new THREE.DataTexture(data,n,rows,THREE.RGBAFormat,THREE.FloatType);map.wrapS=THREE.RepeatWrapping;map.needsUpdate=true
 return new THREE.ShaderMaterial({
  uniforms:{uTime:{value:0},uBend:bendUniform,uDeep:{value:new THREE.Color(o.deep)},uShallow:{value:new THREE.Color(o.shallow)},uFog:{value:new THREE.Color(o.fog)},uReach:{value:map},uMid:{value:lands.map(l=>new THREE.Vector2(l.c.x,l.c.z))}},
  vertexShader:`uniform float uTime;uniform vec3 uBend;varying vec3 vW;
   void main(){vec4 wp=modelMatrix*vec4(position,1.);wp.y+=sin(wp.x*.3+uTime*.8)*.04+cos(wp.z*.35+uTime*.6)*.04;
    vW=wp.xyz;float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;wp.y-=(dz*dz+dx*dx)*uBend.z;gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader:`uniform float uTime;uniform vec3 uDeep,uShallow,uFog,uBend;uniform sampler2D uReach;uniform vec2 uMid[${rows}];varying vec3 vW;
   float reach(float a,int k){float f=fract(a/6.2831853)*${n}.,i=floor(f);int x=int(i)%${n};return mix(texelFetch(uReach,ivec2(x,k),0).r,texelFetch(uReach,ivec2((x+1)%${n},k),0).r,f-i);}
   void main(){float d=1e3,a=0.,ds=1e3,near2=1e3;
    for(int k=0;k<${rows};k++){vec2 q=vW.xz-uMid[k];float b=atan(q.y,q.x),e=length(q)-reach(b,k);if(e<d){near2=d;d=e;a=b;}else near2=min(near2,e);}
    float sm=max(0.,1.-abs(near2-d)/5.);ds=d-sm*sm*1.25;float meet=smoothstep(.1,1.1,near2-d);
    float band=smoothstep(2.4,2.6,ds+.2*sin(vW.x*.5+vW.z*.4+uTime*.5))*.5+smoothstep(6.4,6.7,ds)*.5;vec3 col=mix(uShallow,uDeep,band);
    float r1=abs(d-.35-.16*sin(uTime*1.2+a*7.)),r2=abs(d-1.5-.22*sin(uTime*.9+a*5.)),surf=(1.-smoothstep(.12,.17,r1))+(1.-smoothstep(.05,.09,r2))*.55*meet;
    vec2 q=vW.xz*vec2(.42,.95)+vec2(uTime*.05,0.),cell=floor(q),f=fract(q)-.5;float h=fract(sin(dot(cell,vec2(12.98,78.23)))*43758.5);
    f+=vec2(h-.5,fract(h*7.)-.5)*.4;float glint=(1.-smoothstep(.03,.06,abs(f.y+f.x*f.x*1.1)))*(1.-smoothstep(.16,.26,abs(f.x)))*step(.45,h)*(.32+.25*sin(uTime+h*30.))*smoothstep(1.6,2.6,d);
    col*=1.+.05*sin(vW.x*.7+sin(vW.z*.9)*1.6)*sin(vW.z*1.1+sin(vW.x*.5));col=mix(col,vec3(1.),clamp(surf+glint,0.,1.));
    float far=smoothstep(30.,74.,length(vW.xz-vec2(uBend.x,uBend.y)));gl_FragColor=vec4(mix(col,uFog,far),1.);
    #include <colorspace_fragment>
   }`,
 })
}
