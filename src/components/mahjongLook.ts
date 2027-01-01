/** The tables KONO Mahjong can be played at: each has a cloth of its own, tile backs to match and a rack for your tiles.
 * All of it is drawn here. Which one you like is kept on this device. */
export type LookId='garden'|'sakura'|'tide'|'honey'|'night'
export type Look={id:LookId;name:string;/** The cloth, and the line on it */felt:string;line:string;/** A tile's back, light and dark */back:string;deep:string;/** The rack, top and bottom */rack:[string,string]}
export const LOOKS:Look[]=[
 {id:'garden',name:'Jade',felt:'#2c8a62',line:'#49a87c',back:'#2f9a68',deep:'#1c5e40',rack:['#8a5230','#6b3a20']},
 {id:'sakura',name:'Blossom',felt:'#b9587f',line:'#f0a8c4',back:'#ee86ad',deep:'#a84570',rack:['#a8625a','#7c3f42']},
 {id:'tide',name:'Tide',felt:'#1f6f8f',line:'#7fd0e0',back:'#3f9fc4',deep:'#1c5a7c',rack:['#7a6a5c','#564a42']},
 {id:'honey',name:'Honey',felt:'#b0762a',line:'#f3cf7c',back:'#f0ae35',deep:'#a9661a',rack:['#7d4a28','#552f18']},
 {id:'night',name:'Stars',felt:'#37346f',line:'#9d95e6',back:'#6a5fc0',deep:'#372f78',rack:['#5b3f6e','#3b284c']},
]
const KEY='kono-mahjong-table'
export const readLook=():LookId=>{try{const v=localStorage.getItem(KEY);return LOOKS.find(l=>l.id===v)?.id??'garden'}catch{return 'garden'}}
export const saveLook=(id:LookId)=>{try{localStorage.setItem(KEY,id)}catch{/* not kept */}}
export const lookOf=(id?:string)=>LOOKS.find(l=>l.id===id)??LOOKS[0]

type G=CanvasRenderingContext2D
const at=(g:G,x:number,y:number,turn:number,size:number,draw:()=>void)=>{g.save();g.translate(x,y);g.rotate(turn);g.scale(size,size);draw();g.restore()}
/** Scattered, the same each time. */
const bit=(i:number,k:number)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5;return v-Math.floor(v)}
/** Each in a 2×2 box round the middle. */
function blossom(g:G,petal:string,heart:string){
 g.fillStyle=petal;for(let i=0;i<5;i++){g.save();g.rotate(i/5*Math.PI*2);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-.62,-.3,-.5,-1,-.15,-1);g.lineTo(0,-.82);g.lineTo(.15,-1);g.bezierCurveTo(.5,-1,.62,-.3,0,0);g.fill();g.restore()}
 g.fillStyle=heart;g.beginPath();g.arc(0,0,.2,0,7);g.fill()
}
function star(g:G,n=5,deep=.45){g.beginPath();for(let i=0;i<n*2;i++){const r=i%2?deep:1,a=i/n/2*Math.PI*2-Math.PI/2;g[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}g.closePath();g.fill()}
function hexagon(g:G){g.beginPath();for(let i=0;i<6;i++){const a=i/6*Math.PI*2+Math.PI/6;g[i?'lineTo':'moveTo'](Math.cos(a),Math.sin(a))}g.closePath()}
function bee(g:G){
 g.fillStyle='#fff8';for(const s of [-1,1]){g.beginPath();g.ellipse(s*.3,-.5,.3,.45,s*.5,0,7);g.fill()}
 g.fillStyle='#ffd34d';g.beginPath();g.ellipse(0,0,.8,.55,0,0,7);g.fill();g.save();g.clip();g.fillStyle='#5a3418';g.fillRect(-.3,-1,.24,2);g.fillRect(.16,-1,.24,2);g.restore();g.fillStyle='#5a3418';g.beginPath();g.arc(.72,-.06,.24,0,7);g.fill()
}
function wave(g:G){for(const r of [1,.72,.44]){g.beginPath();g.arc(0,0,r,Math.PI,0);g.stroke()}}

/** The cloth, `w` by `h`. Quiet in the middle, where the tiles go. */
export function paintTable(g:G,id:LookId,w:number,h:number){
 const l=lookOf(id),u=w/100;g.fillStyle=l.felt;g.fillRect(0,0,w,h);if(id==='garden')return
 const soft=(x:number,y:number)=>Math.min(1,Math.max(.28,Math.hypot((x-w/2)/(w*.5),(y-h*.4)/(h*.42))))
 if(id==='sakura'){
  g.strokeStyle='#7c3557';g.lineCap='round';for(const [x,y,s,t] of [[0,0,1,0],[w,h*.02,1,Math.PI/2],[0,h*.86,1,-Math.PI/2],[w,h*.86,1,Math.PI]] as const)at(g,x,y,t,u*s,()=>{for(const [a,b,c,d,k] of [[0,6,14,10,1.6],[12,9,26,7,1],[10,9,16,20,1]]){g.lineWidth=k;g.beginPath();g.moveTo(a,b);g.quadraticCurveTo((a+c)/2,b+2,c,d);g.stroke()}for(const [a,b,k] of [[8,6,3.4],[16,11,4],[25,7,3.4],[16,20,3.6],[21,13,2.4],[6,13,2.6]])at(g,a,b,a,k,()=>blossom(g,'#ffc3d9','#ffe7a0'))})
  for(let i=0;i<46;i++){const x=bit(i,1)*w,y=bit(i,2)*h;g.globalAlpha=.55*soft(x,y);at(g,x,y,bit(i,3)*6,u*(.9+bit(i,4)),()=>{g.fillStyle='#ffc3d9';g.beginPath();g.ellipse(0,0,.55,1,0,0,7);g.fill()})}
 }else if(id==='tide'){
  g.strokeStyle='#8fdcea';const r=u*5;g.lineWidth=.12;for(let row=0;row*r*.9<h+r;row++)for(let c=-1;c*r*2<w+r*2;c++){const x=c*r*2+(row%2?r:0),y=row*r*.9;g.globalAlpha=.42*soft(x,y);at(g,x,y,0,r*.94,()=>wave(g))}
  for(const [x,y,t] of [[.09,.1,.5],[.92,.09,2.4],[.08,.8,-.4],[.93,.78,3.5]])at(g,x*w,y*h,t,u*5,()=>{g.globalAlpha=.95;g.fillStyle='#ffb08a';g.beginPath();g.ellipse(0,0,1,.5,0,0,7);g.fill();g.beginPath();g.moveTo(-.8,0);g.lineTo(-1.6,-.5);g.lineTo(-1.45,.5);g.fill();g.fillStyle='#fff1dc';g.fillRect(-.2,-.49,.24,.98);g.fillStyle='#3a2420';g.beginPath();g.arc(.6,-.12,.1,0,7);g.fill()})
 }else if(id==='honey'){
  const r=u*5.2;for(let row=-1;row*r*1.5<h+r;row++)for(let c=-1;c*r*1.732<w+r*2;c++){const x=c*r*1.732+(row%2?r*.866:0),y=row*r*1.5,k=soft(x,y);at(g,x,y,0,r*.92,()=>{hexagon(g);g.globalAlpha=bit(row*31+c,5)>.72?.5*k:.14*k;g.fillStyle='#ffca52';g.fill();g.globalAlpha=.6*k;g.strokeStyle='#e9a83e';g.lineWidth=.08;g.stroke()})}
  g.globalAlpha=1;for(const [x,y,t] of [[.08,.11,.4],[.9,.08,2.7],[.93,.5,-1.2],[.07,.56,.9],[.1,.83,-.3],[.9,.82,3.4]])at(g,x*w,y*h,t,u*3.1,()=>bee(g))
 }else{
  for(let i=0;i<120;i++){const x=bit(i,1)*w,y=bit(i,2)*h;g.globalAlpha=(.35+bit(i,3)*.5)*soft(x,y);g.fillStyle=i%5?'#cfc9ff':'#ffe79a';at(g,x,y,bit(i,4),u*(i%5?.28:.85),()=>star(g))}
  g.globalAlpha=1;at(g,w*.1,h*.1,-.4,u*6,()=>{g.fillStyle='#ffe79a';g.beginPath();g.arc(0,0,1,.5,5.2);g.quadraticCurveTo(-.35,0,.877,.48);g.fill()})
  const sky=[[[.8,.05],[.87,.09],[.95,.07],[.93,.14],[.85,.16]],[[.05,.7],[.1,.75],[.06,.81],[.13,.86]],[[.9,.72],[.94,.78],[.88,.84],[.95,.88]]];g.lineWidth=u*.25;g.strokeStyle='#a9a1f0';for(const c of sky){g.beginPath();c.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](x*w,y*h));g.stroke();g.fillStyle='#fff6cf';for(const [x,y] of c)at(g,x*w,y*h,0,u*1.15,()=>star(g,4,.4))}
 }
 g.globalAlpha=1
}
/** What's on a tile's back (nothing for the jade one, which is plain). */
export function paintTileBack(g:G,id:LookId,w:number,h:number){
 const l=lookOf(id);g.fillStyle=l.back;g.fillRect(0,0,w,h);if(id==='garden')return
 g.strokeStyle='#ffffff66';g.lineWidth=w*.04;g.beginPath();g.roundRect(w*.09,w*.09,w*.82,h-w*.18,w*.1);g.stroke()
 if(id==='sakura')at(g,w/2,h/2,0,w*.3,()=>blossom(g,'#fff0f6','#ffd35a'))
 else if(id==='tide'){g.strokeStyle='#e6fbff';g.lineWidth=.13;for(const [x,y] of [[.5,.44],[.28,.62],[.72,.62],[.5,.8]])at(g,w*x,h*y,0,w*.2,()=>wave(g))}
 else if(id==='honey'){for(const [x,y] of [[.5,.27],[.32,.5],[.68,.5],[.5,.73]])at(g,w*x,h*y,0,w*.19,()=>{hexagon(g);g.fillStyle='#ffe08a';g.fill();g.strokeStyle=l.deep;g.lineWidth=.14;g.stroke()})}
 else{g.fillStyle='#ffe79a';at(g,w/2,h*.46,0,w*.27,()=>star(g));g.fillStyle='#d9d4ff';for(const [x,y] of [[.27,.76],[.72,.79],[.75,.2]])at(g,w*x,h*y,0,w*.07,()=>star(g,4,.4))}
}
const made=new Map<string,string>()
export function lookPicture(kind:'cloth'|'back',id:LookId){
 const key=kind+id,had=made.get(key);if(had)return had
 const c=document.createElement('canvas');c.width=kind==='back'?96:260;c.height=kind==='back'?132:200;const g=c.getContext('2d')!;if(kind==='back')paintTileBack(g,id,c.width,c.height);else paintTable(g,id,c.width,c.height)
 const url=c.toDataURL('image/png');made.set(key,url);return url
}
