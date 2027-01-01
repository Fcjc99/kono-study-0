/** Mahjong tiles, painted once each: dots, bamboo and characters with their number small in the corner, winds with
 * their letter, and dragons. The same pictures are used for your tiles and on the 3D table. */
export const TILE_W=132,TILE_H=176
const RED='#c8372d',GREEN='#2f8a4c',BLUE='#2b62ad',INK='#3a2822',FONT='ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold",Nunito,system-ui,sans-serif',HAN='"Songti SC","Noto Serif CJK SC","Noto Serif SC","Source Han Serif SC",SimSun,"Hiragino Mincho ProN","Noto Sans CJK SC","WenQuanYi Zen Hei",serif'
type G=CanvasRenderingContext2D
const P:Record<number,[number,number][]>={1:[[.5,.5]],2:[[.5,.24],[.5,.76]],3:[[.22,.2],[.5,.5],[.78,.8]],4:[[.27,.24],[.73,.24],[.27,.76],[.73,.76]],5:[[.24,.2],[.76,.2],[.5,.5],[.24,.8],[.76,.8]],6:[[.27,.18],[.73,.18],[.27,.52],[.73,.52],[.27,.83],[.73,.83]],7:[[.2,.13],[.5,.23],[.8,.33],[.27,.6],[.73,.6],[.27,.86],[.73,.86]],8:[[.28,.13],[.72,.13],[.28,.375],[.72,.375],[.28,.625],[.72,.625],[.28,.87],[.72,.87]],9:[[.2,.16],[.5,.16],[.8,.16],[.2,.5],[.5,.5],[.8,.5],[.2,.84],[.5,.84],[.8,.84]]}
const area={x:22,y:40,w:TILE_W-36,h:TILE_H-60}
function dot(g:G,x:number,y:number,r:number,c:string){
 g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='#fffaf0';g.lineWidth=r*.2;g.beginPath();g.arc(x,y,r*.68,0,7);g.stroke();g.fillStyle='#fffaf0'
 for(let i=0;i<6;i++){const a=i/6*Math.PI*2;g.beginPath();g.arc(x+Math.cos(a)*r*.34,y+Math.sin(a)*r*.34,r*.13,0,7);g.fill()}
}
function stick(g:G,x:number,y:number,h:number,c:string){
 const w=h*.3;g.fillStyle=c;for(const s of [-1,1]){g.beginPath();g.roundRect(x-w/2,y+(s<0?-h/2:h*.02),w,h*.48,w*.45);g.fill()}
 g.fillStyle='#ffffff70';g.beginPath();g.roundRect(x-w*.22,y-h*.4,w*.2,h*.3,2);g.fill();g.beginPath();g.roundRect(x-w*.22,y+h*.1,w*.2,h*.3,2);g.fill()
}
/** KONO peeking out of a bamboo leaf: the one of bamboo. */
function kono(g:G,x:number,y:number,r:number){
 for(const s of [-1,1]){g.fillStyle=s<0?GREEN:'#58ab5c';g.beginPath();g.moveTo(x,y+r*1.25);g.quadraticCurveTo(x+s*r*1.7,y+r*1.1,x+s*r*1.35,y-r*.1);g.quadraticCurveTo(x+s*r*.4,y+r*.5,x,y+r*1.25);g.fill()}
 g.fillStyle='#f3d6a8';g.strokeStyle='#7a4130';g.lineWidth=3;g.beginPath();for(let i=0;i<=44;i++){const a=i/44*Math.PI*2,q=i%2?r:r*.88;g[i?'lineTo':'moveTo'](x+Math.cos(a)*q,y+Math.sin(a)*q*.94)}g.closePath();g.fill();g.stroke()
 for(const s of [-1,1]){g.fillStyle='#2a2030';g.beginPath();g.ellipse(x+s*r*.34,y-r*.04,r*.13,r*.19,0,0,7);g.fill();g.fillStyle='#ff9fb4';g.beginPath();g.ellipse(x+s*r*.6,y+r*.3,r*.16,r*.09,0,0,7);g.fill()}
 g.strokeStyle='#2a2030';g.lineWidth=2.5;g.beginPath();g.arc(x-r*.09,y+r*.24,r*.09,0,Math.PI);g.moveTo(x+r*.18,y+r*.24);g.arc(x+r*.09,y+r*.24,r*.09,0,Math.PI);g.stroke()
}
const painted=new Map<number,HTMLCanvasElement>()
export function tileCanvas(k:number):HTMLCanvasElement{
 const had=painted.get(k);if(had)return had
 const c=document.createElement('canvas');c.width=TILE_W;c.height=TILE_H;const g=c.getContext('2d')!,shade=g.createLinearGradient(0,0,TILE_W,TILE_H);shade.addColorStop(0,'#fffef8');shade.addColorStop(1,'#f3e8d2');g.fillStyle=shade;g.fillRect(0,0,TILE_W,TILE_H)
 g.textAlign='center';g.textBaseline='middle';g.lineCap=g.lineJoin='round'
 const corner=(s:string,color:string)=>{g.font='900 35px '+FONT;g.lineWidth=7;g.strokeStyle='#fffaf0';g.strokeText(s,20,24);g.fillStyle=color;g.fillText(s,20,24)},n=k%9+1,at=([x,y]:[number,number]):[number,number]=>[area.x+x*area.w,area.y+y*area.h]
 if(k<9){const r=n===1?44:n===2?28:n<6?21:n===6?18.5:n===7?15.5:14.5;P[n].forEach((p,i)=>dot(g,...at(p),r,n===1?RED:[BLUE,RED,GREEN][n===5||n===3?(i===Math.floor(n/2)?1:0):n===7?(i<3?2:1):n===9?Math.floor(i/3):n===6?(i<2?2:1):i%2?2:0]));corner(String(n),BLUE)}
 else if(k<18){if(n===1)kono(g,TILE_W/2,TILE_H/2-4,36);else{const h=n<6?52:n===6||n===9?37:28;P[n].forEach((p,i)=>stick(g,...at(p),n===2?56:h,(n===5&&i===2)||(n===7&&i===1)||(n===9&&i%3===1)||(n===3&&i===1)?RED:GREEN))}corner(String(n),GREEN)}
 else if(k<27){g.fillStyle=BLUE;g.font='700 62px '+HAN;g.fillText('一二三四五六七八九'[n-1],TILE_W/2+5,62);g.fillStyle=RED;g.font='700 66px '+HAN;g.fillText('萬',TILE_W/2+2,126);corner(String(n),RED)}
 else if(k<31){g.fillStyle=INK;g.font='700 92px '+HAN;g.fillText('東南西北'[k-27],TILE_W/2,TILE_H/2+10);corner('ESWN'[k-27],INK)}
 else if(k<33){const col=k===31?RED:GREEN;g.fillStyle=col;g.font='700 96px '+HAN;g.fillText(k===31?'中':'發',TILE_W/2,TILE_H/2+8);corner(k===31?'R':'G',col)}
 else{g.strokeStyle=BLUE;g.lineWidth=7;g.beginPath();g.roundRect(24,26,TILE_W-48,TILE_H-52,8);g.stroke();g.lineWidth=3;g.beginPath();g.roundRect(38,40,TILE_W-76,TILE_H-80,5);g.stroke()/* (no letter: W is the West wind) */}
 painted.set(k,c);return c
}
const urls=new Map<number,string>()
export function tileUrl(k:number){let u=urls.get(k);if(!u){u=tileCanvas(k).toDataURL('image/png');urls.set(k,u)}return u}
