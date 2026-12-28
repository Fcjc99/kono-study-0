import * as THREE from 'three'
import {tone} from './paint'

/** KONO's coat for every look it can have (store/konoLooks: the paint shop's colours, and the forms it grows
 * into), matched to the pictures in public/garden/kono/colors. */
type Look={fur:number;bands?:number[];marks?:'blossom'|'leaf'|'star'|'spark'|'dot';tints?:string[];top?:'sprout'|'cherry'|'glasses';belly?:'heart'|'star'}
export const LOOKS:Record<string,Look>={
 classic:{fur:0xffe3bd},
 sakura:{fur:0xffc3d1,marks:'blossom',tints:['#fff6f8']},
 autumn:{fur:0xf08433,marks:'leaf',tints:['#d2402a','#ffd152']},
 ghost:{fur:0xdcf4e4},
 rainbow:{fur:0xc9f0c8,bands:[0xff9fc0,0xffc3b0,0xfff09a,0xb9f0b4,0x9fe3e0,0x7fb4f2]},
 starry:{fur:0x27357a,marks:'star',tints:['#ffe06a','#ffffff']},
 sprout:{fur:0x97d6a4,top:'sprout'},spark:{fur:0xf4c75e},scruff:{fur:0x9aa6ca,marks:'dot',tints:['#6d789e']},
 sage:{fur:0xc3b1ec,top:'glasses',belly:'star'},dash:{fur:0xf2937f},mochi:{fur:0xf6c9ae,top:'cherry'},puff:{fur:0xe4e8fb,belly:'heart'},
 prism:{fur:0x82d1c8,marks:'spark',tints:['#ff8fb0','#ffd95e','#7f8fe6']},golden:{fur:0xf1c550,marks:'spark',tints:['#fffbe6']},
}
export const lookOf=(id:string|null)=>LOOKS[id??'']??LOOKS.classic

/** The coat painted flat: across is once round KONO (its face is a quarter of the way along), up is feet to crown. */
export function coat(id:string|null){
 const L=lookOf(id),W=1024,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d')!
 let v=29;const r=()=>{v=(v*16807)%2147483647;return v/2147483647},css=(n:number,by:number)=>'#'+tone(n,by).getHexString()
 const at=(y:number)=>{if(!L.bands)return L.fur;const p=Math.min(.999,Math.max(0,(y/H-.12)/.74))*(L.bands.length-1),i=Math.floor(p);return new THREE.Color(L.bands[i]).lerp(new THREE.Color(L.bands[Math.min(L.bands.length-1,i+1)]),p-i).getHex()}
 for(let y=0;y<H;y+=4){g.fillStyle=css(at(y),y>H*.7?-.05:0);g.fillRect(0,y,W,4)}
 g.lineCap='round'
 for(let i=0;i<900;i++){const x=r()*W,y=r()*H,l=14+r()*24,b=(r()-.5)*12;g.globalAlpha=.45;g.strokeStyle=css(at(y),r()<.55?(id==='starry'?.14:.4):-.14);g.lineWidth=2+r()*3;for(const ox of [0,x<W/2?W:-W]){g.beginPath();g.moveTo(x+ox,y);g.quadraticCurveTo(x+ox+b,y+l*.5,x+ox+b*.4,y+l);g.stroke()}}
 g.globalAlpha=1
 if(L.marks){const tints=L.tints!
  for(let i=0;i<(L.marks==='star'?90:L.marks==='dot'?34:26);i++){
   const x=((i*.618+.05)%1)*W,y=(.18+.6*((i*.377)%1))*H,big=L.marks!=='star'||i%4===0,s=(L.marks==='dot'?5:big?15:3.5)*(.8+r()*.4)
   // Keep the face clear
   if(big&&L.marks!=='dot'&&Math.abs(x/W-.25)<.1&&y/H>.32&&y/H<.68)continue
   g.save();g.translate(x,y);g.rotate(r()*6);g.fillStyle=tints[i%tints.length]
   if(!big||L.marks==='dot'){g.beginPath();g.arc(0,0,s,0,7);g.fill()}
   else if(L.marks==='blossom'){for(let k=0;k<5;k++){g.rotate(Math.PI*.4);g.beginPath();g.ellipse(0,-s*.62,s*.4,s*.56,0,0,7);g.fill()}g.fillStyle='#ffd25e';g.beginPath();g.arc(0,0,s*.24,0,7);g.fill()}
   else if(L.marks==='leaf'){for(let k=0;k<5;k++){g.save();g.rotate((k-2)*.62);g.beginPath();g.moveTo(0,s*.3);g.quadraticCurveTo(s*.42,-s*.5,0,-s*1.15);g.quadraticCurveTo(-s*.42,-s*.5,0,s*.3);g.fill();g.restore()}}
   else{g.rotate(-r()*6);g.beginPath();for(let k=0;k<8;k++){const a=k/8*Math.PI*2,q=k%2?s*.28:s*1.05;g.lineTo(Math.cos(a)*q,Math.sin(a)*q)}g.closePath();g.fill()}
   g.restore()}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.anisotropy=4;return t
}
