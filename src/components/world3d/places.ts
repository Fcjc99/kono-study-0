import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Kit} from './friends'
import {BRIDGE,bridgeY,type Spot} from './land'

/** What stands out in the wider island: the bridge, the lighthouse and its telescope, the oak's swing, the hollow log
 * and glowing toadstools of the pine wood, the orchard's crates, the parasol on the beach, and the whale offshore. */
const WOOD=0xb9814f,PALE=0xdba56c,SNOW=0xfbfcff
type Opts=Parameters<Kit['mesh']>[2]
const builder=(kit:Kit)=>{const g=new THREE.Group();return {g,put:(geo:THREE.BufferGeometry,color:number,at:[number,number,number],o:Opts={},turn?:[number,number,number],size?:[number,number,number])=>{const m=kit.mesh(geo,color,{ink:.02,...o});m.position.set(...at);if(turn)m.rotation.set(...turn);if(size)m.scale.set(...size);g.add(m);return m}}}

/** Planks over the water in a gentle arch, with posts and a rope rail; along +x from the island to the islet. */
export function bridgeFigure(kit:Kit,winter:boolean){
 const {g,put}=builder(kit),long=BRIDGE.to-BRIDGE.from,c=Math.cos(BRIDGE.a),s=Math.sin(BRIDGE.a),up=(d:number)=>bridgeY({x:c*(BRIDGE.from+d),z:s*(BRIDGE.from+d)})
 const n=Math.round(long/.4);for(let i=0;i<n;i++){const d=(i+.5)*long/n,tilt=Math.atan2(up(d+.1)-up(d-.1),.2);put(new RoundedBoxGeometry(long/n-.03,.11,BRIDGE.half*2+.2,2,.03),i%2?PALE:0xcf9c6c,[d,up(d)-.055,0],{paint:'wood',ink:.022},[0,0,tilt]);if(winter&&i%3)put(new RoundedBoxGeometry(long/n-.1,.05,BRIDGE.half*1.5,2,.02),SNOW,[d,up(d)+.01,0],{ink:false},[0,0,tilt])}
 const posts=5
 for(const side of [-1,1]){const z=side*(BRIDGE.half+.08),tops:THREE.Vector3[]=[]
  for(let i=0;i<=posts;i++){const d=.2+i*(long-.4)/posts,y=up(d);put(new THREE.CylinderGeometry(.065,.085,1.5,8),WOOD,[d,y-.05,z],{paint:'wood'});put(new THREE.SphereGeometry(.085,10,8),winter?SNOW:0xf0c48a,[d,y+.72,z],{ink:.016});tops.push(new THREE.Vector3(d,y+.6,z));if(i<posts)tops.push(new THREE.Vector3(d+(long-.4)/posts/2,up(d+(long-.4)/posts/2)+.43,z))}
  put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tops),40,.03,6),0xf0dcb0,[0,0,0],{ink:.012})}
 return g
}

/** A stout striped lighthouse with a gallery, a lit lantern room and a red cap. `beam` turns by itself after dusk. */
export function lighthouseFigure(kit:Kit,dark:boolean,winter:boolean){
 const {g,put}=builder(kit),white=0xfff6e6,red=0xe2675a,wide=(y:number)=>1.02-.1*y
 put(new THREE.CylinderGeometry(1.2,1.32,.34,26),0xb9a48f,[0,.15,0],{paint:'stone',ink:.026})
 for(let i=0;i<5;i++){const y=.3+i*.72;put(new THREE.CylinderGeometry(wide(y+.72),wide(y),.72,26),i%2?red:white,[0,y+.36,0],{paint:'plaster',ink:.024})}
 put(new THREE.CylinderGeometry(.92,.8,.14,26),0x8a5638,[0,3.96,0],{paint:'wood'})
 for(let i=0;i<10;i++){const a=i/10*Math.PI*2;put(new THREE.CylinderGeometry(.022,.022,.34,6),white,[Math.cos(a)*.84,4.18,Math.sin(a)*.84],{ink:.012})}
 put(new THREE.TorusGeometry(.84,.028,6,30),white,[0,4.36,0],{ink:.014},[Math.PI/2,0,0])
 put(new THREE.CylinderGeometry(.44,.46,.62,18),dark?0xffe08a:0xbfe2f4,[0,4.34,0],{glow:dark?1:.12,ink:.018})
 for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.3;put(new THREE.CylinderGeometry(.025,.025,.64,6),0x8a5638,[Math.cos(a)*.46,4.34,Math.sin(a)*.46],{ink:false})}
 put(new THREE.ConeGeometry(.66,.56,22),winter?SNOW:red,[0,4.93,0],{paint:winter?undefined:'plaster',ink:.024});put(new THREE.SphereGeometry(.09,12,9),0xffc93c,[0,5.25,0],{ink:.014})
 // A round-topped door and two small windows, facing the way you come
 const door=new THREE.Group();for(const [w,c,z] of [[.36,0x8a5638,0],[.29,0x5b78b8,.03]] as const){const m=kit.mesh(new THREE.CapsuleGeometry(w,.62,6,18),c,{paint:'wood',ink:.016});m.scale.z=.2;m.position.set(0,.62,.97+z);door.add(m)}
 const knob=kit.mesh(new THREE.SphereGeometry(.035,8,6),0xffc93c,{ink:.008});knob.position.set(.14,.66,1.08);door.add(knob);door.rotation.y=-.5;g.add(door)
 for(const [y,a] of [[1.95,-.2],[3.05,.35]] as const){const r=wide(y)-.02;put(new THREE.SphereGeometry(.17,16,12),dark?0xffd98a:0x9fd0e6,[Math.sin(a)*r,y,Math.cos(a)*r],{glow:dark?.9:.1,ink:.02},[0,a,0],[1,1.15,.3])}
 return g
}
export function beamFigure(){
 const g=new THREE.Group(),geo=new THREE.ConeGeometry(1.25,9,20,8,true),y=geo.attributes.position,fade=new Float32Array(y.count*4).fill(1);for(let i=0;i<y.count;i++)fade[i*4+3]=(y.getY(i)/9+.5)**1.4
 geo.setAttribute('color',new THREE.BufferAttribute(fade,4))
 for(const s of [-1,1]){const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0xffe9a8,vertexColors:true,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));m.rotation.z=s*Math.PI/2;m.position.x=s*4.7;g.add(m)}
 return g
}
/** A brass telescope on three legs, pointing out to sea. */
export function telescopeFigure(kit:Kit){
 const {g,put}=builder(kit);for(let i=0;i<3;i++){const a=i/3*Math.PI*2+.5;put(new THREE.CylinderGeometry(.03,.035,.95,7),WOOD,[Math.cos(a)*.18,.42,Math.sin(a)*.18],{paint:'wood',ink:.014},[Math.sin(a)*.38,0,-Math.cos(a)*-.38])}
 const t=new THREE.Group();for(const [r,l,z,c] of [[.12,.4,-.36,0xe0a63c],[.095,.4,0,0x5b78b8],[.07,.34,.34,0xe0a63c]] as const){const m=kit.mesh(new THREE.CylinderGeometry(r,r*.95,l,16),c,{ink:.016});m.rotation.x=-Math.PI/2;m.position.z=z;t.add(m)}
 t.position.y=.98;t.rotation.x=.2;g.add(t);return g
}

/** The swing on the oak's bough: only the seat and its ropes, so it can sway from where it hangs. */
export function oakSwing(kit:Kit){
 const g=new THREE.Group(),seat=new THREE.Group();seat.position.y=1.9
 for(const s of [-1,1]){const r=kit.mesh(new THREE.CylinderGeometry(.022,.022,1.42,7),0xf0dcb0,{ink:.011});r.position.set(s*.34,-.71,0);seat.add(r);const k=kit.mesh(new THREE.TorusGeometry(.1,.03,6,14),0xf0dcb0,{ink:.01});k.rotation.y=Math.PI/2;k.position.set(s*.34,.02,0);seat.add(k)}
 const b=kit.mesh(new RoundedBoxGeometry(.9,.09,.36,2,.03),0xe2574c,{paint:'wood',ink:.02});b.position.y=-1.42;seat.add(b);seat.userData.swings=true;g.add(seat);return g
}

export function logFigure(kit:Kit,winter:boolean){
 const {g,put}=builder(kit);put(new THREE.CylinderGeometry(.42,.46,1.9,20,1,true),0x9a6540,[0,.42,0],{paint:'wood',ink:.028},[0,0,Math.PI/2])
 for(const s of [-1,1]){put(new THREE.CylinderGeometry(.33,.33,.03,20),0x5a3a28,[s*.93,.42,0],{ink:false},[0,0,Math.PI/2]);put(new THREE.TorusGeometry(.39,.065,8,22),0xe7bd88,[s*.95,.42,0],{ink:.018},[0,Math.PI/2,0])}
 put(new THREE.SphereGeometry(.5,16,10),winter?SNOW:0xa9c65c,[.1,.76,-.02],{paint:winter?undefined:'leaf',ink:.018},undefined,[1.25,.3,.7]);put(new THREE.CylinderGeometry(.1,.14,.5,10),0x9a6540,[-.45,.92,.05],{paint:'wood'},[0,0,.4]);return g
}
export function toadstoolFigure(kit:Kit,q:number,color:number,dark:boolean){
 const {g,put}=builder(kit);put(new THREE.CylinderGeometry(.09*q,.13*q,.42*q,12),0xfff1dc,[0,.2*q,0],{ink:.014});put(new THREE.SphereGeometry(.3*q,20,10,0,Math.PI*2,0,Math.PI/2),color,[0,.36*q,0],{glow:dark?.55:.05,ink:.018},undefined,[1,.85,1])
 for(const [x,y,z] of [[0,.57,.13],[.17,.48,.12],[-.17,.49,.1]] as const)put(new THREE.SphereGeometry(.045*q,8,6),0xfff6e6,[x*q,y*q,z*q],{ink:false,shadow:false});return g
}
/** A toadstool to jump on: broad, springy and plainly up to something. The cap moves by itself. */
export function padFigure(kit:Kit,color:number,dark:boolean){
 const {g,put}=builder(kit),cap=new THREE.Group();put(new THREE.CylinderGeometry(.27,.36,.34,16),0xfff1dc,[0,.15,0],{ink:.02})
 const add=(geo:THREE.BufferGeometry,c:number,at:[number,number,number],o:Opts={},size?:[number,number,number])=>{const m=kit.mesh(geo,c,{ink:.024,...o});m.position.set(...at);if(size)m.scale.set(...size);cap.add(m)}
 add(new THREE.SphereGeometry(.74,28,12,0,Math.PI*2,0,Math.PI/2),color,[0,0,0],{glow:dark?.5:.04},[1,.5,1]);add(new THREE.TorusGeometry(.7,.06,8,28).rotateX(Math.PI/2),0xfff6e6,[0,.01,0],{ink:.016})
 for(const [x,z,r] of [[0,.1,.15],[.4,.22,.1],[-.38,.3,.11],[.1,.52,.085],[-.3,-.28,.11],[.33,-.3,.1]] as const)add(new THREE.SphereGeometry(r,12,8),0xfff6e6,[x,.37*Math.sqrt(Math.max(0,1-(x*x+z*z)/.55)),z],{ink:false,shadow:false},[1,.35,1])
 cap.position.y=.3;cap.userData.cap=true;g.add(cap);return {g,cap}
}
/** The post a sparkle run starts from: a star on a pole, with a pennant. */
export function startFigure(kit:Kit){
 const {g,put}=builder(kit);put(new THREE.CylinderGeometry(.05,.07,1.5,9),WOOD,[0,.75,0],{paint:'wood'})
 const s=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,q=i%2?.15:.33;if(i)s.lineTo(Math.cos(a)*q,Math.sin(a)*q);else s.moveTo(Math.cos(a)*q,Math.sin(a)*q)}
 put(new THREE.ExtrudeGeometry(s,{depth:.08,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2}),0xffd152,[0,1.72,-.04],{glow:.35,ink:.024})
 const f=new THREE.Shape();f.moveTo(0,.17);f.lineTo(.62,0);f.lineTo(0,-.17);f.closePath();put(new THREE.ExtrudeGeometry(f,{depth:.02,bevelEnabled:false}),0xef7f6d,[.05,1.15,0],{ink:.018});return g
}
/** A slatted crate; full of whatever's ripe, or of snow. */
export function crateFigure(kit:Kit,fruit:number){
 const {g,put}=builder(kit);for(const z of [-.28,.28])for(const y of [.1,.27])put(new RoundedBoxGeometry(.82,.13,.05,2,.02),PALE,[0,y,z],{paint:'wood',ink:.016});for(const x of [-.39,.39])for(const y of [.1,.27])put(new RoundedBoxGeometry(.05,.13,.56,2,.02),0xcf9c6c,[x,y,0],{paint:'wood',ink:.016})
 for(let i=0;i<8;i++)put(new THREE.SphereGeometry(.12,12,9),fruit,[-.27+(i%4)*.18,.31+(i%3)*.025,i<4?-.12:.12],{ink:.014});return g
}
/** A striped parasol leaning over a towel, and a sandcastle with a flag. */
export function beachFigure(kit:Kit){
 const {g,put}=builder(kit)
 put(new RoundedBoxGeometry(1.7,.04,.85,2,.015),0x7fc4d8,[0,.03,.1],{paint:'plaster',ink:.018});for(const x of [-.55,0,.55])put(new RoundedBoxGeometry(.17,.045,.86,2,.015),0xfff4e2,[x,.034,.1],{ink:false})
 const p=new THREE.Group(),pole=kit.mesh(new THREE.CylinderGeometry(.035,.035,2.1,8),0xfff1da,{ink:.014});pole.position.y=1.05;p.add(pole)
 for(let i=0;i<8;i++){const m=kit.mesh(new THREE.ConeGeometry(1.15,.52,5,1,true,i*Math.PI/4,Math.PI/4),i%2?0xfff6e4:0xef7f6d,{ink:.016});m.position.y=2.02;p.add(m)}
 const tip=kit.mesh(new THREE.SphereGeometry(.07,10,8),0xffd152,{ink:.012});tip.position.y=2.3;p.add(tip);p.position.set(-1.05,0,-.25);p.rotation.z=-.16;g.add(p)
 const sand=0xeac98f,x=1.75;for(const [dx,dz,r,h] of [[0,0,.34,.42],[.38,.12,.19,.52],[-.36,.14,.19,.46],[.02,-.02,.2,.72]] as const){put(new THREE.CylinderGeometry(r*.85,r,h,14),sand,[x+dx,h/2,dz],{paint:'plaster',ink:.018});for(let i=0;i<5;i++){const a=i/5*Math.PI*2;put(new THREE.BoxGeometry(.07,.08,.07),sand,[x+dx+Math.cos(a)*r*.7,h+.03,dz+Math.sin(a)*r*.7],{ink:.01})}}
 put(new THREE.CylinderGeometry(.012,.012,.34,5),0x8a5638,[x+.02,.95,-.02],{ink:false});put(new THREE.ConeGeometry(.08,.2,3),0xe2574c,[x+.13,1.05,-.02],{ink:.01},[0,0,-Math.PI/2]);return g
}
/** A round, friendly whale: it comes up for whoever looks through the telescope. */
export function whaleFigure(kit:Kit){
 const {g,put}=builder(kit),blue=0x6f9fd4;put(new THREE.SphereGeometry(1,28,18),blue,[0,0,0],{paint:'plaster',ink:.045},undefined,[1.55,.95,1.05]);put(new THREE.SphereGeometry(.93,24,14),0xf3f7ff,[.12,-.2,.12],{ink:false},undefined,[1.5,.82,1.02])
 put(new THREE.SphereGeometry(.07,10,8),0x2a2030,[.95,.12,.87],{ink:false});put(new THREE.SphereGeometry(.11,10,8),0xff9fb4,[.72,-.08,.98],{ink:false},undefined,[1.2,.6,.3])
 for(const s of [-1,1])put(new THREE.SphereGeometry(.42,16,10),blue,[-1.95,.55,s*.36],{ink:.035},[s*.5,0,.5],[.62,.2,1]);put(new THREE.ConeGeometry(.42,1.1,14),blue,[-1.55,.28,0],{ink:.035},[0,0,1.05]);return g
}
export type {Spot}
