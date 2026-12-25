/** A drawing made on an isle: strokes on a 300 by 240 sheet, as whole numbers so a journal full of them stays
 * small. Drawings are kept on this device (the animal being in the journal at all is saved in the plan). */
export type Stroke={c:number;p:number[]}
export type Art=Stroke[]
export const SHEET={w:300,h:240}
export const PENCILS=[['Pencil','#3a3546'],['Red','#d0402f'],['Orange','#e58a1f'],['Green','#3f8a45'],['Blue','#2f77b8'],['Brown','#8a5a35']] as const
/** A smooth line through the points; a tap is a dot. */
export function strokePath(p:number[]):string{
 if(p.length<4)return `M${p[0]} ${p[1]}h.1`
 let d=`M${p[0]} ${p[1]}`
 for(let i=2;i<p.length-2;i+=2)d+=`Q${p[i]} ${p[i+1]} ${(p[i]+p[i+2])/2} ${(p[i+1]+p[i+3])/2}`
 return d+`L${p[p.length-2]} ${p[p.length-1]}`
}
export const inkLength=(art:Art)=>art.reduce((sum,{p})=>{let n=2;for(let i=2;i<p.length;i+=2)n+=Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]);return sum+n},0)
const key=(who:string)=>'kono-isles-art:'+who
/** Reads the kept drawings, dropping anything that isn't one. */
export function readArt(who:string):Record<string,Art>{
 try{
  const v=JSON.parse(localStorage.getItem(key(who))??'{}') as Record<string,unknown>
  return Object.fromEntries(Object.entries(v).flatMap(([id,a])=>Array.isArray(a)?[[id,a.filter((s):s is Stroke=>!!s&&typeof s.c==='number'&&Array.isArray(s.p)&&s.p.length>1&&s.p.every((n:unknown)=>Number.isFinite(n)))] as const]:[]).filter(([,a])=>a.length))
 }catch{return {}}
}
/** False when the device has no room left for it. */
export function saveArt(who:string,all:Record<string,Art>):boolean{try{localStorage.setItem(key(who),JSON.stringify(all));return true}catch{return false}}
