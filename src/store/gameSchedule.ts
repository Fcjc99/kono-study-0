import {uid,type AppData,type CalendarEvent} from './model'
import {addDays} from './studyScheduler'

/** Game schedules (components/SportsSetup › Games): the games in a league or team schedule, read from
 * pasted text (an email, a website) or a photo or PDF's text. It understands the usual layouts:
 * a line per game ("Sat 4/11 9:00 AM Field 3 Tigers v Hawks", "vs. Hanover — Tue 10/14 4pm",
 * "@ Wildcats 10/16 6:30"), a day heading with games under it, and a table copied a cell per line
 * (date, time, opponent, HOME/AWAY). A league schedule lists every team's games, so it finds the teams
 * and keeps only yours, with the opponent, home or away (the first team listed is home, unless the
 * schedule says otherwise), and the field. Saving adds new games and updates moved ones (the same
 * opponent on the same day) instead of adding them twice. */

export type Game={date:string;time?:string;endTime?:string;opponent:string;home?:boolean;place:string;line:string}
export type GameRead={games:Game[];teams:string[];needsTeam:boolean}

const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
const MONTH='(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.?'
const WEEKDAY=/\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|nesday|sday|urday)?\b\.?,?/gi
const pad=(n:number)=>String(n).padStart(2,'0')
const clean=(s:string)=>s.replace(/\(\s*\)/g,' ').replace(/^[^(]*\)|\([^)]*$/g,m=>m.replace(/[()]/g,'')).replace(/[|•·,;]+/g,' ').replace(/\s*[-–—]\s*$/,'').replace(/^\s*[-–—:]\s*/,'').replace(/\s+/g,' ').trim()

/** The year a month and day falls in: from four months back to a year ahead of today. */
function withYear(month:number,day:number,year:number|undefined,today:string):string|null{
 if(month<1||month>12||day<1||day>31)return null
 if(year!==undefined){const y=year<100?2000+year:year;return y+'-'+pad(month)+'-'+pad(day)}
 const t=Number(today.slice(0,4)),from=addDays(today,-120)
 for(const y of [t-1,t,t+1]){const d=y+'-'+pad(month)+'-'+pad(day);if(d>=from)return d}
 return null
}

/** A date in the text, and the text with it taken out. */
export function findDate(s:string,order:'mdy'|'dmy',today:string):{date:string;rest:string}|null{
 let m=s.match(new RegExp('\\b'+MONTH+'\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s*(\\d{4}))?','i'))
 if(m){const date=withYear(MONTHS.indexOf(m[1].slice(0,3).toLowerCase())+1,Number(m[2]),m[3]?Number(m[3]):undefined,today);if(date)return {date,rest:s.replace(m[0],' ')}}
 m=s.match(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+'+MONTH+'(?:,?\\s*(\\d{4}))?','i'))
 if(m){const date=withYear(MONTHS.indexOf(m[2].slice(0,3).toLowerCase())+1,Number(m[1]),m[3]?Number(m[3]):undefined,today);if(date)return {date,rest:s.replace(m[0],' ')}}
 m=s.match(/(?<![\d:])(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?(?![\d:])/)
 if(m){const [a,b]=[Number(m[1]),Number(m[2])],date=order==='mdy'?withYear(a,b,m[3]?Number(m[3]):undefined,today):withYear(b,a,m[3]?Number(m[3]):undefined,today);if(date)return {date,rest:s.replace(m[0],' ')}}
 return null
}

/** A start time (and an end, for "4-5:30pm"), and the text with it taken out. Without AM or PM,
 * 1 to 6 o'clock is the afternoon: games don't start at 4 in the morning. */
export function findTime(s:string):{time:string;endTime?:string;rest:string}|null{
 const re=/(?:\bat\s+)?\b(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?\s*m?\.?(?:\s*[-–—to]+\s*(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?\s*m?\.?)?(?![\d/])/gi
 for(const m of s.matchAll(re)){
  const hasColon=m[2]!==undefined,ap=(m[3]??m[6])?.toLowerCase()
  if(!hasColon&&!ap)continue
  if(m[3]===undefined&&m[2]===undefined)continue
  const to24=(h:number,mm:number,ap?:string)=>{if(h>23||mm>59)return null;if(ap==='p'&&h<12)h+=12;else if(ap==='a'&&h===12)h=0;else if(!ap&&h>=1&&h<=6)h+=12;return pad(h)+':'+pad(mm)}
  const time=to24(Number(m[1]),Number(m[2]??0),m[3]?.toLowerCase()??(m[4]?m[6]?.toLowerCase():undefined))
  if(!time)continue
  const endTime=m[4]?to24(Number(m[4]),Number(m[5]??0),m[6]?.toLowerCase()??m[3]?.toLowerCase())??undefined:undefined
  return {time,...(endTime&&endTime>time?{endTime}:{}),rest:s.replace(m[0],' ')}
 }
 return null
}

const PLACE_WORDS=['field','fld','court','diamond','pitch','rink','gym','gymnasium','pool','arena','park','stadium','complex','center','centre','fieldhouse','ice','turf']
const either=(w:string)=>'['+w[0].toUpperCase()+w[0]+']'+w.slice(1)
/** A place: a few capitalized words ending in a place word, and a number ("Riverside Park", "Field 3",
 * "Eagle Arena", "Court 2B"). */
const PLACE=new RegExp('(?:[A-Z][\\w\'.-]*\\s+){0,3}(?:'+PLACE_WORDS.map(either).join('|')+')\\b\\.?(?:\\s*#?\\s*\\d+[A-Za-z]?)?')
/** A numbered field or court on its own ("Field 3", "Court 2B"), found first so the team next to it stays the team. */
const NUMBERED=new RegExp('(?:'+['field','fld','court','diamond','pitch','rink','pool','turf','gym'].map(either).join('|')+')\\b\\.?\\s*#?\\s*\\d+[A-Za-z]?\\b')
export const placeIn=(s:string)=>s.match(NUMBERED)??s.match(PLACE)
/** Notes that aren't the game: "Game 1:", "(arrive 30 min early)", "Week 3". */
const NOTES=/\b(game|match|week|wk|round|rd)\s*#?\s*\d+\s*:?|\([^)]*\b(arrive|early|warm|bring|wear|jersey|uniform|snack)[^)]*\)|\b(arrive|please arrive|warm-?ups?)\b[^,.;|]*/gi
type Raw={date:string;time?:string;endTime?:string;a?:string;b?:string;sep?:string;only?:string;home?:boolean;place?:string;rest:string;line:string}

/** One game's text (a line, or a few table cells joined), or null if it isn't a game. */
function readRecord(text:string,date:string|null,order:'mdy'|'dmy',today:string):Raw|null{
 if(/\b(bye|no games?|cancel+ed|off week)\b/i.test(text))return null
 let s=' '+text.replace(/[–—]/g,'-')+' '
 const d=findDate(s,order,today);if(d)s=d.rest
 const day=d?.date??date;if(!day)return null
 const t=findTime(s);if(t)s=t.rest
 s=s.replace(WEEKDAY,' ').replace(NOTES,' ')
 // A place in brackets at the end: "Tigers v Hawks (Field 3)".
 const par=s.match(/\(([^()]{2,60})\)\s*$/),place=par&&!/^\s*[HA]\s*$/i.test(par[1])?clean(par[1]):undefined
 if(place)s=s.replace(par![0],' ')
 const at=place?{place}:{}
 let home:boolean|undefined
 const ha=s.match(/\(\s*([HA])\s*\)|\b(home|away)\b/i)
 if(ha){home=(ha[1]??ha[2]).toLowerCase().startsWith('h');s=s.replace(ha[0],' ')}
 // "vs Hanover" / "@ Wildcats" / "at Wildcats": a team's own schedule, the opponent only.
 const lead=s.match(/^\s*(vs\.?|v\.?|versus|@|at)\s+(.+)$/i)
 if(lead){const away=/^(@|at)$/i.test(lead[1]);return {date:day,...t&&{time:t.time,...(t.endTime?{endTime:t.endTime}:{})},only:lead[2],home:home??!away,...at,rest:'',line:text}}
 const vs=s.match(/^(.*?\S)\s+(vs\.?|v\.?|versus|@)\s+(\S.*)$/i)
 if(vs)return {date:day,...t&&{time:t.time,...(t.endTime?{endTime:t.endTime}:{})},a:vs[1],sep:vs[2],b:vs[3],...(home!==undefined?{home}:{}),...at,rest:'',line:text}
 // A table row: the date, the time, the opponent and HOME or AWAY, without "vs".
 const rest=clean(s)
 if(t&&rest&&home!==undefined)return {date:day,time:t.time,...(t.endTime?{endTime:t.endTime}:{}),only:rest,home,...at,rest:'',line:text}
 if(t&&rest&&/[a-z]{3}/i.test(rest)&&!/^(date|time|opponent|location)/i.test(rest))return {date:day,time:t.time,...(t.endTime?{endTime:t.endTime}:{}),only:rest,...at,rest:'',line:text}
 return null
}

/** Split a side of "A v B" into the team and a place next to it ("Riverside Park Hawks"). */
function splitSide(side:string,teams:string[],left:boolean):{team:string;place:string}{
 const s=clean(side),low=s.toLowerCase()
 const known=teams.filter(x=>left?low.endsWith(x.toLowerCase()):low.startsWith(x.toLowerCase())).sort((a,b)=>b.length-a.length)[0]
 if(known){const place=left?s.slice(0,s.length-known.length):s.slice(known.length);return {team:s.slice(left?s.length-known.length:0,left?undefined:known.length),place:clean(place)}}
 const p=placeIn(s)
 if(p){const team=clean(s.replace(p[0],' '));if(team)return {team,place:clean(p[0])}}
 return {team:s,place:''}
}

export function readGames(text:string,options:{team?:string;order?:'mdy'|'dmy';today:string}):GameRead{
 const order=options.order??'mdy'
 const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).slice(0,2000)
 const raws:Raw[]=[]
 let date:string|null=null,buffer:string[]=[]
 const flush=()=>{if(buffer.length){const r=readRecord(buffer.join(' | '),date,order,options.today);if(r)raws.push(r)}buffer=[]}
 for(const line of lines){
  const own=readRecord(line,date,order,options.today),d=findDate(' '+line+' ',order,options.today)
  if(own&&(own.a||own.only)&&(own.time||d)&&(own.a||!d||findTime(line))){flush();if(d)date=d.date;raws.push(own);continue}
  if(d){flush();date=d.date;buffer=[line];continue}
  if(buffer.length)buffer.push(line)
 }
 flush()
 // The teams: every side of "A v B", counted; one that is a team plus a place is cut down to the team.
 const count=new Map<string,number>()
 for(const r of raws)for(const side of [r.a,r.b])if(side){const p=placeIn(side),k=clean(p?side.replace(p[0],' '):side);if(k)count.set(k,(count.get(k)??0)+1)}
 const names=[...count.keys()].sort((a,b)=>a.length-b.length)
 const teams=names.filter(n=>!names.some(o=>o!==n&&o.length<n.length&&(n.toLowerCase().endsWith(' '+o.toLowerCase())||n.toLowerCase().startsWith(o.toLowerCase()+' '))&&(count.get(o)??0)>=1))
 const pairs=raws.filter(r=>r.a&&r.b)
 const want=options.team?.trim().toLowerCase()
 // Whose games: the team asked for; or, when one team is in every game, that team.
 const inAll=teams.filter(team=>pairs.length>1&&pairs.every(r=>(clean(r.a!)+' '+clean(r.b!)).toLowerCase().includes(team.toLowerCase())))
 const mine=want||(inAll.length===1?inAll[0].toLowerCase():'')
 const needsTeam=!mine&&pairs.length>0&&teams.length>2
 const games:Game[]=[]
 for(const r of raws){
  if(r.only!==undefined){
   const at=r.only.match(/^(.*?\S)\s+(?:at|@)\s+(.+)$/i),paren=r.only.match(/^(.*?)\s*\(([^)]*)\)\s*$/)
   const {team,place}=at?{team:at[1],place:at[2]}:paren&&PLACE.test(paren[2])?{team:paren[1],place:paren[2]}:splitSide(r.only,teams,false)
   games.push({date:r.date,...(r.time?{time:r.time}:{}),...(r.endTime?{endTime:r.endTime}:{}),opponent:clean(team),...(r.home!==undefined?{home:r.home}:{}),place:r.place??clean(place),line:r.line});continue}
  const A=splitSide(r.a!,teams,true),B=splitSide(r.b!,teams,false)
  const isA=!!mine&&A.team.toLowerCase().includes(mine),isB=!!mine&&B.team.toLowerCase().includes(mine)
  if(mine&&!isA&&!isB)continue
  if(needsTeam)continue
  const away=r.sep==='@',firstHome=!away
  const usFirst=mine?isA:true
  games.push({date:r.date,...(r.time?{time:r.time}:{}),...(r.endTime?{endTime:r.endTime}:{}),opponent:usFirst?B.team:A.team,home:r.home!==undefined?r.home:usFirst===firstHome,place:r.place??(A.place||B.place),line:r.line})
 }
 const seen=new Set<string>()
 const unique=games.filter(g=>g.opponent&&!seen.has(g.date+g.time+g.opponent.toLowerCase())&&(seen.add(g.date+g.time+g.opponent.toLowerCase()),true)).sort((a,b)=>(a.date+(a.time??'')).localeCompare(b.date+(b.time??'')))
 return {games:needsTeam?[]:unique,teams:pairs.length?teams:[],needsTeam}
}

/** A game's calendar title: "Soccer vs Hawks" at home, "Soccer @ Hawks" away. */
export const gameTitle=(sport:string,g:Pick<Game,'opponent'|'home'>)=>(sport.trim()||'Game')+(g.home===false?' @ ':' vs ')+g.opponent
const endAfter=(time:string,minutes:number)=>{const m=Math.min(23*60+59,Number(time.slice(0,2))*60+Number(time.slice(3))+minutes);return pad(Math.floor(m/60))+':'+pad(m%60)}

export type GamePlan={game:Game;status:'new'|'moved'|'same';existing?:CalendarEvent;was?:string}
/** Each game against what's already on the calendar for that kid: new, moved (the same opponent that
 * day at another time or place), or already there. */
export function planGames(data:Pick<AppData,'calendarEvents'>,profileId:string,games:Game[],kidId?:string):GamePlan[]{
 const theirs=data.calendarEvents.filter(e=>e.profileId===profileId&&e.kind==='sports'&&(e.kidId??'')===(kidId??''))
 return games.map(game=>{
  const existing=theirs.find(e=>e.date===game.date&&e.title.toLowerCase().endsWith(' '+game.opponent.toLowerCase()))
  if(!existing)return {game,status:'new'}
  const same=(existing.time??'')===(game.time??existing.time??'')&&(!game.place||(existing.location??'')===game.place)
  return same?{game,status:'same',existing}:{game,status:'moved',existing,was:existing.time??''}
 })
}

/** Add the new games and move the moved ones. */
export function saveGames(data:AppData,profileId:string,plans:GamePlan[],o:{sport:string;kidId?:string;minutes:number}):AppData{
 const moved=new Map(plans.filter(p=>p.status==='moved').map(p=>[p.existing!.id,p.game]))
 const events=data.calendarEvents.map(e=>{const g=moved.get(e.id);if(!g)return e
  return {...e,title:gameTitle(o.sport,g),...(g.time?{time:g.time,endTime:g.endTime??endAfter(g.time,o.minutes)}:{}),...(g.place?{location:g.place}:{})}})
 for(const {game:g} of plans.filter(p=>p.status==='new'))events.push({id:uid('event'),profileId,date:g.date,title:gameTitle(o.sport,g),kind:'sports',notes:'',done:false,...(o.kidId?{kidId:o.kidId}:{}),...(g.time?{time:g.time,endTime:g.endTime??endAfter(g.time,o.minutes)}:{}),...(g.place?{location:g.place}:{})})
 return {...data,calendarEvents:events}
}
