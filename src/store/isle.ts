/** KONO's 3D island as it's kept with the account (store/konoCare › isle) and how two devices' islands become one.
 * What the things are (crops, builds, fish) is in store/islandLife, which only the island itself loads; this is
 * just their shape, so it can sit in the startup code with the rest of the plan. */
export type IslePlot={crop:string;base:number;watered:string[]}
export type IsleBuilt={id:string;item:string;x:number;z:number;turn:number}
export type IsleCatch={n:number;best:number}
export type Isle={v:1;plots:(IslePlot|null)[];basket:Record<string,number>;fish:Record<string,IsleCatch>;found:Record<string,number>;built:IsleBuilt[];day:string;gathered:string[];/** Presents family left, waiting in the mailbox */post?:IslePost[]}
export type IslePost={id:string;from:string;item:string;n:number}
/** Kept in `found` as a best rather than a count. */
export const BESTS=['tune','rope','derby','run','sneak']
/** How many beds each garden has: vegetables first, then flowers. */
export const HALF=6
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=80
const whole=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>0?Math.min(9999,Math.floor(v)):0
const spot=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:0
const list=(v:unknown,max:number)=>Array.isArray(v)?v.slice(0,max):[]
const counts=(v:unknown)=>Object.fromEntries(Object.entries(record(v)?v:{}).filter(([k,n])=>text(k)&&whole(n)).slice(0,300).map(([k,n])=>[k,whole(n)]))
/** Reads a saved island: odd parts are dropped, never a reason to refuse the plan. */
export function readIsle(raw:unknown):Isle|undefined{
 if(!record(raw)||raw.v!==1)return undefined
 return {v:1,
  plots:list(raw.plots,HALF*4).map(p=>record(p)&&text(p.crop)?{crop:p.crop,base:whole(p.base),watered:list(p.watered,60).filter(text).slice(-20)}:null),
  basket:counts(raw.basket),found:counts(raw.found),
  fish:Object.fromEntries(Object.entries(record(raw.fish)?raw.fish:{}).flatMap(([k,c])=>text(k)&&record(c)&&whole(c.n)?[[k,{n:whole(c.n),best:whole(c.best)}]]:[]).slice(0,200)),
  built:list(raw.built,200).flatMap(b=>record(b)&&text(b.id)&&text(b.item)?[{id:b.id,item:b.item,x:spot(b.x),z:spot(b.z),turn:spot(b.turn)}]:[]),
  day:text(raw.day)?raw.day:'',gathered:list(raw.gathered,100).filter(text),
  ...(Array.isArray(raw.post)&&raw.post.length?{post:list(raw.post,40).flatMap(p=>record(p)&&text(p.id)&&text(p.item)&&whole(p.n)?[{id:p.id,from:text(p.from)?p.from:'Family',item:p.item,n:whole(p.n)}]:[])}:{})}
}
/** The same whatever order things were written in. */
const flat=(v:unknown):string=>JSON.stringify(v,(_,x)=>record(x)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a<b?-1:1)):x)
export const sameIsle=(a:unknown,b:unknown)=>flat(a??null)===flat(b??null)
/** What every island starts with. */
export const NEW_ISLE:Isle={v:1,plots:Array.from({length:HALF*2},()=>null),basket:{wood:3,stone:2},fish:{},found:{},built:[],day:'',gathered:[]}
/** Two devices' islands since they last agreed (`base`), as one. It always settles, so the island can never hold up
 * syncing the plan: what each gained or used counts, what either found is kept, and a missing island (an older
 * version of KONO saved the plan) is never taken for an empty one. */
export function mergeIsle(base:Isle|undefined,mine:Isle|undefined,theirs:Isle|undefined):Isle|undefined{
 if(!mine||!theirs)return mine??theirs
 const b=base??NEW_ISLE
 if(sameIsle(mine,theirs)||sameIsle(theirs,b))return mine
 if(sameIsle(mine,b))return theirs
 const keys=(...all:object[])=>[...new Set(all.flatMap(o=>Object.keys(o)))]
 const sum=(was:Record<string,number>,l:Record<string,number>,r:Record<string,number>)=>Object.fromEntries(keys(was,l,r).map(k=>[k,Math.max(0,(l[k]??0)+(r[k]??0)-(was[k]??0))]).filter(([,n])=>n)) as Record<string,number>
 const basket=sum(b.basket,mine.basket,theirs.basket),found=sum(b.found,mine.found,theirs.found)
 for(const k of BESTS){const best=Math.max(mine.found[k]??0,theirs.found[k]??0);if(best)found[k]=best}
 const fish=Object.fromEntries(keys(mine.fish,theirs.fish).map(k=>{const l=mine.fish[k],r=theirs.fish[k];return [k,{n:Math.max(l?.n??0,r?.n??0,(l?.n??0)+(r?.n??0)-(b.fish[k]?.n??0)),best:Math.max(l?.best??0,r?.best??0)}]}))
 const same=(x?:IslePlot|null,y?:IslePlot|null)=>!!x&&!!y&&x.crop===y.crop&&x.base===y.base,moved:{p:IslePlot;i:number}[]=[]
 const plots=Array.from({length:Math.max(mine.plots.length,theirs.plots.length)},(_,i):IslePlot|null=>{
  const was=b.plots[i]??null,l=mine.plots[i]??null,r=theirs.plots[i]??null
  if(sameIsle(l,r)||sameIsle(r,was))return l
  if(sameIsle(l,was))return r
  if(l&&r&&same(l,r))return {...l,watered:[...new Set([...l.watered,...r.watered])].sort().slice(-20)}
  // Picked on one while the other only watered it: picked. Otherwise a new plant wins over what it replaced.
  if(!l||same(l,was))return same(r,was)?null:r
  if(!r||same(r,was))return l
  moved.push({p:r,i});return l
 })
 // Both planted the same bed: the other plant goes to a free one in the same garden, or straight to the basket
 for(const {p,i} of moved){const free=plots.findIndex((q,j)=>!q&&(j<HALF)===(i<HALF));if(free>=0)plots[free]=p;else basket[p.crop]=(basket[p.crop]??0)+1}
 // Presents: new ones from either side; one opened on either is gone
 const had=new Set((b.post??[]).map(p=>p.id)),here=(l:Isle,id:string)=>!!l.post?.some(p=>p.id===id),post=[...(mine.post??[]),...(theirs.post??[]).filter(p=>!here(mine,p.id))].filter(p=>!had.has(p.id)||here(mine,p.id)&&here(theirs,p.id))
 const at=(l:Isle)=>new Map(l.built.map(q=>[q.id,q])),wb=at(b),lb=at(mine),rb=at(theirs)
 const built=[...new Set([...lb.keys(),...rb.keys()])].flatMap(id=>{const was=wb.get(id),l=lb.get(id),r=rb.get(id);if(was&&(!l||!r))return [];if(!l||!r)return [(l??r)!];return [sameIsle(l,was)?r:l]})
 const [late,early]=mine.day>=theirs.day?[mine,theirs]:[theirs,mine]
 return {v:1,plots,basket,fish,found,built,day:late.day,gathered:late.day===early.day?[...new Set([...late.gathered,...early.gathered])]:late.gathered,...(post.length?{post}:{})}
}
/** Leaving something you grew in someone's mailbox: yours has one less, theirs has a present waiting. */
export function leavePresent(mine:Isle|undefined,theirs:Isle|undefined,id:string,from:string,item:string):{mine:Isle;theirs:Isle}|null{
 const a=mine??NEW_ISLE,b=theirs??NEW_ISLE;if((a.basket[item]??0)<1||(b.post?.length??0)>=20)return null
 return {mine:{...a,basket:Object.fromEntries(Object.entries(a.basket).map(([k,n]):[string,number]=>[k,k===item?n-1:n]).filter(([,n])=>n>0))},theirs:{...b,post:[...(b.post??[]),{id,from:from.slice(0,40),item,n:1}]}}
}
