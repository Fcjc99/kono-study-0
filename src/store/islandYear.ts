import {SEASONS} from './stickers'
import {OUTFITS} from './konoWardrobe'
import {FINDS} from './konoFinds'
import {SEASON_WINDOWS,type SeasonId} from './seasonWindows'

/** The island's year (KONO Town › Books › Island year): each season, its days, what it brings (stickers,
 * outfits, treasures) and whether it's on now or how far away. Nothing is ever "last chance": a season
 * comes back every year, and what you collected stays. */
export type YearEntry={id:string;label:string;emoji:string;dates:string;brings:string;now:boolean;inDays:number}
const md=(d:Date)=>String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
const nice=(m:string)=>new Date('2026-'+m+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})
/** Days from `today` until a month-day comes round (0 when it's today). */
function daysUntil(today:string,monthDay:string){
 const t=new Date(today+'T12:00:00');let d=new Date(t.getFullYear()+'-'+monthDay+'T12:00:00')
 if(d<t)d=new Date((t.getFullYear()+1)+'-'+monthDay+'T12:00:00')
 return Math.round((d.getTime()-t.getTime())/86_400_000)
}
const inRange=(from:string,to:string,m:string)=>from<=to?m>=from&&m<=to:m>=from||m<=to
export function islandYear(today:string):YearEntry[]{
 const m=md(new Date(today+'T12:00:00'))
 return SEASONS.map(s=>{
  const w=SEASON_WINDOWS[s.id as SeasonId],outfits=OUTFITS.filter(o=>o.season===s.id).length,finds=FINDS.filter(f=>f.season===s.id).length
  const brings=[s.stickers.length?s.stickers.length+' sticker'+(s.stickers.length===1?'':'s'):'',outfits?outfits+' outfit'+(outfits===1?'':'s'):'',finds?finds+' treasure'+(finds===1?'':'s'):''].filter(Boolean).join(', ')
  const from=w?.from??s.from,to=w?.to??s.to
  return {id:s.id,label:s.label,emoji:s.emoji,dates:nice(from)+' – '+nice(to),brings:(brings||'The island’s seasonal look')+(w&&s.to!==w.to&&s.stickers.length?' (stickers until '+s.until+')':''),now:inRange(from,to,m),inDays:daysUntil(today,from)}
 }).sort((a,b)=>Number(b.now)-Number(a.now)||a.inDays-b.inDays)
}
