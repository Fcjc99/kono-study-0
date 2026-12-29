import * as THREE from 'three'

/** The brushwork for KONO's 3D island: every surface is painted here by hand-like strokes on a canvas (grass,
 * worn paths, stone, thatch, wood, fur), in the warm storybook colours of the island on the KONO page. */

export type Paint='leaf'|'fur'|'thatch'|'wood'|'stone'|'plaster'
export type Season='spring'|'summer'|'autumn'|'winter'
type Pt=readonly [number,number]
const dice=(seed:number)=>{let v=seed;return ()=>{v=(v*16807)%2147483647;return v/2147483647}}
/** A lighter, sunnier or deeper, cooler version of a colour, as an artist would mix it. */
export function tone(color:number,by:number){
 const c=new THREE.Color(color)
 return by>=0?c.lerp(new THREE.Color(0xfff3c4),by):c.lerp(new THREE.Color(0x5d3a4a),-by)
}
const css=(color:number,by:number)=>'#'+tone(color,by).getHexString()
const finish=(c:HTMLCanvasElement)=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}

/** A tile of painted surface that repeats without a seam. */
export function surface(kind:Paint,color:number){
 const S=512,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d')!,r=dice(kind.length*97+(color%9973)+3)
 g.fillStyle=css(color,0);g.fillRect(0,0,S,S);g.lineCap=g.lineJoin='round'
 const tiled=(x:number,y:number,draw:()=>void)=>{for(const ox of [0,x<S/2?S:-S])for(const oy of [0,y<S/2?S:-S]){g.save();g.translate(x+ox,y+oy);draw();g.restore()}}
 const wash=(n:number,size:number,by:number,a:number)=>{for(let i=0;i<n;i++){const x=r()*S,y=r()*S,w=size*(.5+r()),h=w*(.4+r()*.4),t=r()*3;tiled(x,y,()=>{g.globalAlpha=a;g.fillStyle=css(color,r()<.5?by:-by);g.rotate(t);g.beginPath();g.ellipse(0,0,w,h,0,0,7);g.fill()})}g.globalAlpha=1}
 if(kind==='fur'){
  wash(18,60,.1,.35)
  for(let i=0;i<420;i++){const x=r()*S,y=r()*S,l=16+r()*26,b=(r()-.5)*14,by=r()<.55?.4:-.13;tiled(x,y,()=>{g.strokeStyle=css(color,by);g.globalAlpha=.5;g.lineWidth=2+r()*3;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(b,l*.5,b*.4,l);g.stroke()})}
 }else if(kind==='leaf'){
  wash(26,46,.14,.4)
  for(let i=0;i<260;i++){const x=r()*S,y=r()*S,t=(r()-.5)*1.6,by=r()<.5?.3:-.2,l=12+r()*12;tiled(x,y,()=>{g.rotate(t);g.globalAlpha=.75;g.fillStyle=css(color,by);g.beginPath();g.moveTo(0,-l);g.quadraticCurveTo(l*.7,0,0,l);g.quadraticCurveTo(-l*.7,0,0,-l);g.fill()})}
 }else if(kind==='thatch'){
  for(let row=0;row<5;row++){const y0=row*S/5
   g.globalAlpha=.55;g.fillStyle=css(color,-.32);g.fillRect(0,y0,S,16);g.globalAlpha=1
   for(let i=0;i<150;i++){const x=r()*S,y=y0+r()*70,l=34+r()*44,by=[.45,.25,-.12,-.26][Math.floor(r()*4)];tiled(x,y,()=>{g.globalAlpha=.75;g.strokeStyle=css(color,by);g.lineWidth=2+r()*4;g.beginPath();g.moveTo(0,0);g.lineTo((r()-.5)*9,l);g.stroke()})}}
 }else if(kind==='wood'){
  wash(10,90,.1,.3)
  for(let i=0;i<34;i++){const y=(i+.5)/34*S+(r()-.5)*8,by=r()<.4?.28:-.24,a=3+r()*5,p=r()*6;g.globalAlpha=.6;g.strokeStyle=css(color,by);g.lineWidth=1.5+r()*3.5;g.beginPath();for(let x=0;x<=S;x+=16)g.lineTo(x,y+Math.sin(x/S*Math.PI*4+p)*a);g.stroke()}
  for(let i=0;i<4;i++){const x=r()*S,y=r()*S;tiled(x,y,()=>{g.globalAlpha=.6;g.strokeStyle=css(color,-.4);g.lineWidth=3;for(const k of [1,.5]){g.beginPath();g.ellipse(0,0,24*k,11*k,0,0,7);g.stroke()}})}
 }else if(kind==='plaster'){
  wash(30,60,.12,.35)
  for(let i=0;i<90;i++){const x=r()*S,y=r()*S,l=18+r()*36;tiled(x,y,()=>{g.globalAlpha=.4;g.strokeStyle=css(color,r()<.5?.5:-.13);g.lineWidth=3+r()*4;g.beginPath();g.moveTo(0,0);g.lineTo(l,(r()-.5)*7);g.stroke()})}
 }else{
  // Fitted boulders in uneven courses, each lit from the upper left, with ink in the gaps
  g.fillStyle=css(color,-.55);g.fillRect(0,0,S,S)
  for(let row=0;row<3;row++){const h=S/3,n=4,off=r()*S
   for(let i=0;i<n;i++){const w=S/n,x=(off+i*w+w/2)%S,y=row*h+h/2,rw=w*(.44+r()*.06),rh=h*(.42+r()*.06),by=(r()-.5)*.24,turn=(r()-.5)*.08
    const stone=(k:number)=>{g.beginPath();g.roundRect(-rw*k,-rh*k,rw*2*k,rh*2*k,Math.min(rw,rh)*.5);g.fill()}
    tiled(x,y,()=>{g.rotate(turn);g.globalAlpha=1;g.fillStyle=css(color,by-.2);stone(1);g.save();g.translate(-4,-6);g.fillStyle=css(color,by);stone(.88);g.translate(-rw*.12,-rh*.34);g.scale(.72,.36);g.globalAlpha=.6;g.fillStyle=css(color,.4);stone(.8);g.restore()
     g.globalAlpha=.45;g.strokeStyle=css(color,-.42);g.lineWidth=3;g.beginPath();g.moveTo(rw*.3,-rh*.2);g.lineTo(rw*.15,rh*.15);g.lineTo(rw*.38,rh*.4);g.stroke()})}}
 }
 g.globalAlpha=1;return finish(c)
}

/** The top of the island seen from above, `span` world units across: mottled grass (or snow) with worn paths. */
const GRASS:Record<Season,{base:number;shades:string[];rim:string}>={
 spring:{base:0xb6d873,shades:['#d6e68c','#9ac766','#c3dc7c','#86b85d'],rim:'#a9b55c'},
 summer:{base:0xb9d168,shades:['#d3de7d','#9fc058','#c6d76f','#8db350'],rim:'#b7a857'},
 autumn:{base:0xcfc066,shades:['#e4d483','#b7ab52','#d9c76d','#a89c49'],rim:'#b18a4c'},
 winter:{base:0xf3f5fc,shades:['#ffffff','#dfe6f6','#e9edfa','#d3dcf1'],rim:'#c9cfe6'},
}
export function ground(span:number,season:Season,paths:Pt[][],small:boolean){
 const S=small?1536:2560,wide=(span/28)**2,k=S/span,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d')!,r=dice(41)
 const at=(v:number)=>(v+span/2)*k
 const winter=season==='winter',{base,shades,rim}=GRASS[season]
 g.fillStyle='#'+new THREE.Color(base).getHexString();g.fillRect(0,0,S,S);g.lineCap='round'
 for(let i=0;i<420*wide;i++){g.globalAlpha=.2;g.fillStyle=shades[i%4];g.beginPath();g.ellipse(r()*S,r()*S,(.4+r()*1.3)*k,(.2+r()*.5)*k,(r()-.5)*.8,0,7);g.fill()}
 // Tufts, dabbed on a few blades at a time
 const tufts=(n:number,a:number)=>{for(let i=0;i<n;i++){const x=r()*S,y=r()*S,h=(.07+r()*.1)*k;g.globalAlpha=a*(.5+r()*.5);g.strokeStyle=shades[Math.floor(r()*4)];g.lineWidth=(.02+r()*.025)*k
  g.beginPath();if(winter){g.moveTo(x,y);g.quadraticCurveTo(x+h,y-h*.35,x+h*2.2,y)}else for(const lean of [-.6,0,.6]){g.moveTo(x+lean*h*.3,y);g.lineTo(x+lean*h,y-h)}g.stroke()}}
 tufts((winter?1500:8500)*wide,.75)
 // Paths: worn in with uneven edges, a darker rim, footworn strokes and pebbles
 const walk=(draw:(x:number,y:number)=>void,step:number)=>{for(const p of paths){const curve=new THREE.CatmullRomCurve3(p.map(([x,z])=>new THREE.Vector3(x,0,z))),n=Math.ceil(curve.getLength()/step);for(let i=0;i<=n;i++){const v=curve.getPoint(i/n);draw(at(v.x),at(v.z))}}}
 const [sand,pale,mark]=winter?['#e3dfe6','#f1edf0','#c4c2d6']:['#ecc98d','#f8dfae','#cf9f68']
 g.globalAlpha=1;g.fillStyle=rim;walk((x,y)=>{g.beginPath();g.ellipse(x+(r()-.5)*.24*k,y+(r()-.5)*.2*k,(.62+r()*.14)*k,(.52+r()*.12)*k,0,0,7);g.fill()},.16)
 g.fillStyle=sand;walk((x,y)=>{g.beginPath();g.ellipse(x+(r()-.5)*.2*k,y+(r()-.5)*.16*k,(.53+r()*.1)*k,(.44+r()*.1)*k,0,0,7);g.fill()},.14)
 for(let pass=0;pass<3;pass++)walk((x,y)=>{const px=x+(r()-.5)*.95*k,py=y+(r()-.5)*.75*k,l=(.08+r()*.22)*k;g.globalAlpha=.7;g.strokeStyle=r()<.62?pale:mark;g.lineWidth=(.025+r()*.05)*k;g.beginPath();g.moveTo(px-l/2,py);g.quadraticCurveTo(px,py-.03*k,px+l/2,py);g.stroke()},.13)
 walk((x,y)=>{if(r()<.55)return;const side=r()<.5?-1:1,px=x+side*(.5+r()*.16)*k,py=y+(r()-.5)*.4*k,s=(.05+r()*.06)*k;g.globalAlpha=1;g.fillStyle=winter?'#a9abc4':'#a98a68';g.beginPath();g.ellipse(px,py+s*.25,s*1.15,s*.8,0,0,7);g.fill();g.fillStyle=winter?'#eceaf2':'#efe0c4';g.beginPath();g.ellipse(px-s*.1,py-s*.1,s*.95,s*.6,0,0,7);g.fill()},.3)
 // What the season drops: blossom petals, or a scatter of leaves
 const litter=season==='spring'?['#ffd9e2','#fbeef0','#f7b9c8']:season==='autumn'?['#d9713f','#e6a53f','#c2553a','#efc45a']:[]
 if(litter.length)for(let i=0;i<620*wide;i++){const x=r()*S,y=r()*S,l=(.05+r()*.05)*k;g.save();g.translate(x,y);g.rotate(r()*6);g.globalAlpha=.9;g.fillStyle=litter[i%litter.length];g.beginPath();g.moveTo(-l,0);g.quadraticCurveTo(0,-l*.8,l,0);g.quadraticCurveTo(0,l*.8,-l,0);g.fill();g.restore()}
 g.globalAlpha=1;const t=finish(c);t.anisotropy=8;t.repeat.set(1/span,1/span);t.offset.set(.5,.5);return t
}

/** The sky: a soft wash with heaped-up summer clouds in three tones (and stars at night). Square; wraps sideways. */
export function skyPainting(top:string,low:string,phase:'morning'|'afternoon'|'evening'|'night'){
 const S=1024,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d')!,r=dice(7)
 const grad=g.createLinearGradient(0,0,0,S);grad.addColorStop(0,top);grad.addColorStop(.3,low);grad.addColorStop(1,low);g.fillStyle=grad;g.fillRect(0,0,S,S)
 const night=phase==='night',dusk=phase==='evening'
 for(let i=0;i<90;i++){g.globalAlpha=.07;g.fillStyle=i%2?'#ffffff':top;const x=r()*S,y=r()*S*.34,w=60+r()*130,h=5+r()*12;for(const ox of [-S,0,S]){g.beginPath();g.ellipse(x+ox,y,w,h,0,0,7);g.fill()}}
 if(night){g.fillStyle='#fff8d8';for(let i=0;i<90;i++){g.globalAlpha=.4+r()*.6;g.beginPath();g.arc(r()*S,r()*S*.3,.8+r()*1.8,0,7);g.fill()}}
 g.globalAlpha=1
 const tones=night?['#3d4788','#525c9f','#6c76b6','#8791cb']:dusk?['#d99a9c','#f3b7a2','#ffd3b4','#fff0d6']:['#b9d3ea','#dbe8f3','#f6f5ee','#fffdf3']
 const cloud=(cx:number,cy:number,k:number)=>{
  // Heaped puffs: tall in the middle, trailing off to flat wisps at the sides
  const puffs:number[][]=[];for(let i=0;i<34;i++){const u=(r()-.5)*2,h=Math.pow(1-Math.abs(u),1.3)*92;puffs.push([u*128,-r()*h,(15+r()*17)*(1-Math.abs(u)*.55)])}
  puffs.sort((a,b)=>a[1]-b[1])
  for(const ox of [-S,0,S]){
   g.save();g.translate(cx+ox,cy);g.scale(k,k)
   for(const [w,y,a] of [[150,9,.8],[116,15,.45]]){g.globalAlpha=a;g.fillStyle=tones[1];g.beginPath();g.ellipse(0,y,w,8,0,0,7);g.fill()}
   g.globalAlpha=1
   // One tone at a time over the whole heap, so it reads as a single mass
   for(const [tone,dx,dy,size] of [[0,.05,.12,1.04],[1,0,0,1],[2,-.1,-.16,.84],[3,-.2,-.34,.56]] as const){g.fillStyle=tones[tone];for(const [x,y,s] of puffs){g.beginPath();g.arc(x+s*dx,y+s*dy,s*size,0,7);g.fill()}}
   g.restore()}
 }
 for(const [x,y,k] of [[130,92,.62],[500,168,1],[800,74,.5],[300,236,.5],[745,232,.72],[985,196,.6]] as const)cloud(x,y,k)
 const t=finish(c);t.userData.x=0;return t
}

/** One blade or leaf that grows from `at` along `dir`; it takes its light from `up`, so a clump shades as one mass. */
export function blade(at:THREE.Vector3,dir:THREE.Vector3,up:THREE.Vector3,len:number,wide:number,thick=.4){
 const b=new THREE.SphereGeometry(1,5,4).scale(wide,len/2,wide*thick).translate(0,len*.38,0)
 b.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize())).translate(at.x,at.y,at.z)
 const n=b.attributes.normal,u=up.clone().normalize();for(let i=0;i<n.count;i++)n.setXYZ(i,u.x,u.y,u.z)
 return b
}
/** Evenly spread directions over a ball. */
export const around=(n:number)=>Array.from({length:n},(_,i)=>{const y=1-(i+.5)/n*2,q=Math.sqrt(1-y*y),a=i*2.39996;return new THREE.Vector3(Math.cos(a)*q,y,Math.sin(a)*q)})
