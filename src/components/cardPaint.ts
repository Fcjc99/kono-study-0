import {tileCanvas} from './tileArt'
import {artOf,CARD_ART,paintArt,type Layer} from '../store/cardArt'
import {faceName,type Side} from '../store/lastCard'
import type {Shell} from '../store/sevenShells'
import {FACE_ICON,HUE_INK,HUE_SIGN,NIGHT_INK,SHELL_NAME,SHELL_TINT} from '../store/cardRobots'

/** The faces and backs of the cards, painted: for the 3D table (world3d/cardFaces) and the arcade's covers. */
export type TableGame='seven'|'last'|'tiles'
/** A card's day side is its front; Flip Side cards have a night side where the others have a back. */
export type Art={shell:Shell}|{card:Side&{pass?:boolean;lamp?:number};night?:Side}|{tile:number}
const W=220,H=316,INK='#4a2f27',CREAM='#fffaf0'
/** The lanterns' colors, in order (store/lastCard › LAMPS). */
export const LAMP_TINT=['#ff7d78','#55b4f0','#7ccf5a','#ffcb3d']
export const artKey=(a:Art)=>'tile' in a?'t'+a.tile:'shell' in a?'s'+a.shell.k+('n' in a.shell?a.shell.n:''):'c'+(a.card.hue??'')+a.card.face+(a.card.pass?'p':'')+(a.card.lamp!==undefined?'l'+a.card.lamp:'')
export const nightKey=(s:Side)=>'n'+(s.hue??'')+s.face
const font=(n:number)=>`900 ${n}px ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold",Nunito,system-ui,sans-serif`
const light=(v:number)=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,seen=(v:number)=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055
/** Two colors mixed as light mixes */
const mix=(a:string,b:string,t:number)=>'#'+[1,3,5].map(i=>{const [x,y]=[a,b].map(c=>light(parseInt(c.length<7?c[(i+1)/2]+c[(i+1)/2]:c.slice(i,i+2),16)/255));return Math.round(seen(x+(y-x)*t)*255).toString(16).padStart(2,'0')}).join('')
function sheet(draw:(g:CanvasRenderingContext2D)=>void){
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d')!
 g.lineJoin=g.lineCap='round';g.textAlign='center';g.textBaseline='middle';draw(g)
 return c
}
/** Paper with an ink edge and, inside it, a panel of color. */
function paper(g:CanvasRenderingContext2D,edge:string,inside:string|CanvasGradient){
 g.fillStyle=edge;g.fillRect(0,0,W,H);g.strokeStyle=INK;g.lineWidth=14;g.strokeRect(0,0,W,H)
 g.fillStyle=inside;g.beginPath();g.roundRect(20,20,W-40,H-40,24);g.fill()
}
function gloss(g:CanvasRenderingContext2D){const s=g.createLinearGradient(0,0,W,H);s.addColorStop(0,'#ffffff55');s.addColorStop(.38,'#ffffff10');s.addColorStop(.4,'#ffffff00');s.addColorStop(1,'#0000001c');g.fillStyle=s;g.fillRect(7,7,W-14,H-14)}
const text=(g:CanvasRenderingContext2D,s:string,x:number,y:number,n:number,c:string,edge?:string)=>{g.font=font(n);if(edge){g.lineWidth=n*.17;g.strokeStyle=edge;g.strokeText(s,x,y)}g.fillStyle=c;g.fillText(s,x,y)}

function shellFace(c:Shell){
 return sheet(g=>{
  if(c.k==='num'){
   const tint=SHELL_TINT[c.n],l=g.createLinearGradient(0,20,0,H);l.addColorStop(0,mix(tint,CREAM,.78));l.addColorStop(1,mix(tint,CREAM,.5));paper(g,CREAM,l)
   g.save();g.translate(24,52);g.scale(4.3,4.3);g.fillStyle=mix(tint,CREAM,.18);g.strokeStyle=INK;g.lineWidth=1.7
   const p=new Path2D('M20 34C6 32 1 22 3 13c3-1 4-6 8-7 3-4 6-4 9-4s6 0 9 4c4 1 5 6 8 7 2 9-3 19-17 21z');g.fill(p);g.stroke(p)
   g.strokeStyle=mix(tint,'#2c1720',.35);g.lineWidth=1.3;g.stroke(new Path2D('M20 32V9M18 32L10 12M22 32l8-20M16 32L6 19M24 32l10-13'));g.restore()
   text(g,String(c.n),W/2,140,c.n>9?116:132,INK,CREAM);text(g,'×'+Math.max(1,c.n),W/2,H-58,34,mix(tint,'#2c1720',.6))
  }else if(c.k==='plus'||c.k==='double'){const l=g.createLinearGradient(0,20,0,H);l.addColorStop(0,'#fff0b0');l.addColorStop(1,'#ffc545');paper(g,CREAM,l);text(g,c.k==='plus'?'+'+c.n:'×2',W/2,H/2,c.k==='plus'&&c.n>9?86:104,'#6b3208',CREAM)}
  else{const l=g.createLinearGradient(0,20,0,H);l.addColorStop(0,'#e2f7ff');l.addColorStop(1,'#84cfe8');paper(g,CREAM,l);paintArt(g,CARD_ART[c.k],W/2-69,46,2.9);const [a,b]=SHELL_NAME[c.k].split(' ');text(g,a,W/2,222,42,'#173c4b');text(g,b,W/2,264,42,'#173c4b')}
  gloss(g)
 })
}
function sign(g:CanvasRenderingContext2D,hue:keyof typeof HUE_SIGN,x:number,y:number,k:number,c:string){g.save();g.translate(x,y);g.scale(k,k);const p=new Path2D(HUE_SIGN[hue]);g.fillStyle=g.strokeStyle=c;g.lineWidth=hue==='leaf'||hue==='wave'?3.4:1.5;if(hue==='coral'||hue==='sun')g.fill(p);g.stroke(p);g.restore()}
function cardFace(c:Side&{pass?:boolean;lamp?:number},night=false){
 return sheet(g=>{
  const paperC=night?'#2a2150':CREAM,oval=night?'#1d1640':CREAM,[bright,dark]=c.hue?(night?NIGHT_INK:HUE_INK)[c.hue]:night?['#fff','#fff3d2']:['#fff',INK]
  if(c.hue){const l=g.createLinearGradient(0,0,0,H);l.addColorStop(0,mix(bright,'#ffffff',.16));l.addColorStop(1,mix(bright,night?'#1d1640':dark,.25));paper(g,paperC,l)}
  else{paper(g,paperC,paperC);g.save();g.beginPath();g.roundRect(20,20,W-40,H-40,24);g.clip();(['coral','sun','wave','leaf'] as const).forEach((h,i)=>{g.fillStyle=(night?NIGHT_INK:HUE_INK)[h][0];g.fillRect(i%2?W/2:0,i<2?0:H/2,W/2,H/2)});g.restore()}
  g.save();g.translate(W/2,H/2-(typeof c.face==='number'?0:12));g.rotate(.16);g.fillStyle=oval;g.strokeStyle=INK;g.lineWidth=5;g.beginPath();g.ellipse(0,0,74,typeof c.face==='number'?104:88,0,0,7);g.fill();g.stroke();g.restore()
  const f=c.face,word=FACE_ICON[f]
  if(typeof f==='number')text(g,String(f),W/2,H/2+4,144,dark)
  else if(f==='nap'||f==='turn'||f==='rainbow'){g.save();g.translate(W/2-62,H/2-74);g.scale(3.1,3.1);g.lineWidth=5;g.strokeStyle=g.fillStyle=dark
   if(f==='nap')g.fill(new Path2D('M26 6A15 15 0 1 0 34 28 13 13 0 0 1 26 6z'))
   else if(f==='turn')g.stroke(new Path2D('M9 17A12 12 0 0 1 31 15M31 7v9h-9M31 23A12 12 0 0 1 9 25M9 33v-9h9'))
   else for(const [r,col] of [[15,'#e8604f'],[10,'#eba91d'],[5,'#4a97dd']] as const){g.strokeStyle=col;g.beginPath();g.arc(20,28,r,Math.PI,0);g.stroke()}
   g.restore()}
  else if(/^[+↺]/.test(word))text(g,word,W/2,H/2-8,word.length>2?82:100,dark)
  else if(artOf(f))paintArt(g,artOf(f)!,W/2-60,H/2-70,2.5)
  // What a special card is called, along the foot
  if(typeof f!=='number'){const s=faceName(f);if(!/^\+/.test(s)){g.fillStyle=oval;g.strokeStyle=INK;g.lineWidth=4;g.beginPath();g.roundRect(17,H-70,W-34,46,16);g.fill();g.stroke();text(g,s,W/2,H-46,Math.min(34,250/s.length*1.32),dark)}}
  if(c.hue)for(const turn of typeof f==='number'?[0,1]:[0]){g.save();if(turn){g.translate(W,H);g.rotate(Math.PI)}g.fillStyle=oval;g.beginPath();g.roundRect(28,28,typeof f==='number'?72:46,44,15);g.fill();sign(g,c.hue,33,32,1.5,dark);if(typeof f==='number')text(g,String(f),84,52,36,dark);g.restore()}
  if(c.lamp!==undefined){const x=W-50,y=52;g.fillStyle=LAMP_TINT[c.lamp];g.strokeStyle=INK;g.lineWidth=6;g.lineJoin='round';g.beginPath();g.moveTo(x-16,y-18);g.lineTo(x+16,y-18);g.lineTo(x+23,y+10);g.lineTo(x+13,y+25);g.lineTo(x-13,y+25);g.lineTo(x-23,y+10);g.closePath();g.fill();g.stroke();g.beginPath();g.moveTo(x-10,y-26);g.lineTo(x+10,y-26);g.moveTo(x,y-26);g.lineTo(x,y-36);g.stroke()}
  if(c.pass){g.fillStyle='#ffcb57';g.strokeStyle=INK;g.lineWidth=5;g.beginPath();g.arc(W-48,50,24,0,7);g.fill();g.stroke();text(g,'⇄',W-48,51,34,INK)}
  gloss(g)
 })
}
export const paintNight=(s:Side)=>cardFace(s,true)
export const paintFace=(a:Art)=>'tile' in a?tileCanvas(a.tile):'shell' in a?shellFace(a.shell):cardFace(a.card)
/** The backs: striped sea shells for KONO Seven, KONO's own face for KONO Last Card. */
/** A picture or a word as a thick sticker that can stand up off the table: dark sides, a cream rim, and the picture. */
export function paintSticker(what:Layer[]|string,color='#ffe07a'){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;g.lineJoin=g.lineCap='round';g.textAlign='center';g.textBaseline='middle'
 const all=(line:number,ink:string,y:number)=>{
  g.strokeStyle=g.fillStyle=ink
  if(typeof what==='string'){g.font='900 '+(what.length>2?96:124)+'px ui-rounded,"SF Pro Rounded",Nunito,system-ui,sans-serif';g.lineWidth=line*4.6;g.strokeText(what,128,122+y);g.fillText(what,128,122+y)}
  else{g.save();g.translate(32,24+y);g.scale(4,4);for(const [d,fill,w=2.6] of what){const p=new Path2D(d);g.lineWidth=w+line;g.stroke(p);if(fill)g.fill(p)}g.restore()}
 }
 for(let y=18;y>=0;y-=2)all(6.5,'#4a2f27',y)
 all(4.2,CREAM,0)
 if(typeof what==='string'){g.fillStyle=color;g.fillText(what,128,122)}else paintArt(g,what,32,24,4)
 return c
}
export const paintBack=(game:TableGame)=>sheet(g=>{
 const [a,b]=game==='seven'?['#58b3c6','#3d94aa']:['#9a78d4','#7b5bb0'];paper(g,CREAM,a);g.save();g.beginPath();g.roundRect(20,20,W-40,H-40,24);g.clip();g.strokeStyle=b;g.lineWidth=13;for(let i=-H;i<W+H;i+=34){g.beginPath();g.moveTo(i,0);g.lineTo(i+H,H);g.stroke()}g.restore()
 g.fillStyle=CREAM;g.strokeStyle=INK;g.lineWidth=5;g.beginPath();g.arc(W/2,H/2,58,0,7);g.fill();g.stroke()
 if(game==='seven')text(g,'7',W/2,H/2+4,84,'#2b7d92')
 else{g.fillStyle='#f3d6a8';g.beginPath();for(let i=0;i<40;i++){const q=i/40*Math.PI*2,r=i%2?44:38;g[i?'lineTo':'moveTo'](W/2+Math.cos(q)*r,H/2+Math.sin(q)*r*.94)}g.closePath();g.fill();g.lineWidth=3.5;g.stroke();g.fillStyle='#2a2030';for(const s of [-1,1]){g.beginPath();g.ellipse(W/2+s*15,H/2-3,6,8.5,0,0,7);g.fill();g.fillStyle='#ff9fb4';g.beginPath();g.ellipse(W/2+s*27,H/2+12,7,4,0,0,7);g.fill();g.fillStyle='#2a2030'}g.beginPath();g.arc(W/2-4,H/2+9,4,0,Math.PI);g.moveTo(W/2+8,H/2+9);g.arc(W/2+4,H/2+9,4,0,Math.PI);g.strokeStyle='#2a2030';g.stroke()}
 gloss(g)
})
/** The cloth on the table: rings, a shell border, and (KONO Seven) a place for each of your seven. */
export function paintCloth(game:TableGame){
 const n=1024,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d')!,[mid,edge,line]=game==='seven'?['#46b1b4','#1f7f8c','#bdeeea']:game==='tiles'?['#5cae6e','#2c7a4c','#d3f3d0']:['#9a77cf','#65449b','#e4d2ff']
 const r=g.createRadialGradient(n/2,n/2,60,n/2,n/2,n/2);r.addColorStop(0,mid);r.addColorStop(1,edge);g.fillStyle=r;g.fillRect(0,0,n,n)
 // Woven, a little
 g.globalAlpha=.05;g.strokeStyle='#fff';g.lineWidth=2;for(let i=0;i<n;i+=9){g.beginPath();g.moveTo(i,0);g.lineTo(i,n);g.moveTo(0,i);g.lineTo(n,i);g.stroke()}g.globalAlpha=1
 g.strokeStyle=line;g.globalAlpha=.55;g.lineWidth=7;g.beginPath();g.arc(n/2,n/2,n*.468,0,7);g.stroke();g.lineWidth=3;g.beginPath();g.arc(n/2,n/2,n*.446,0,7);g.stroke()
 for(let i=0;i<28;i++){const a=i/28*Math.PI*2;g.save();g.translate(n/2+Math.cos(a)*n*.415,n/2+Math.sin(a)*n*.415);g.rotate(a+Math.PI/2);g.beginPath();g.arc(0,6,13,Math.PI,0);g.lineTo(0,20);g.closePath();g.lineWidth=4;g.stroke();g.restore()}
 g.globalAlpha=1;return c
}
const urls=new Map<string,string>()
/** A card's face as a picture, for the page. */
export function faceUrl(a:Art){const k=artKey(a);let u=urls.get(k);if(!u){u=paintFace(a).toDataURL('image/png');urls.set(k,u)}return u}
