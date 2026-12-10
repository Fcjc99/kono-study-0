import {peopleOf,type AppData,type CalendarEvent} from './model'
import {addDays} from './studyScheduler'
import {findDate,findTime,placeIn} from './gameSchedule'
import {isGame} from './teams'

/** A coach's message that changes things (components/CoachMessage): "Practice is cancelled Tuesday",
 * "Saturday's game vs Hawks moved to Sunday at 11, Field 2", "No practice 12/10", "Thursday practice now
 * starts at 5:30". Each sentence that cancels or moves something is matched to the practice or game it
 * means (by day, then practice or game, the sport, the opponent, a time), and comes back as a change to
 * check before it's applied. A sentence it can't match is listed as such, never guessed at. */

export type Change={kind:'cancel'|'move';event:CalendarEvent;to?:{date?:string;time?:string;endTime?:string;place?:string};line:string}
export type ChangeRead={changes:Change[];unmatched:string[]}

const CANCEL=/\b(cancel+(ed)?|called off|no ([a-z]+ ){0,2}(practice|game|match|training|lesson)s?|is off|are off|won'?t be|will not be|postponed|rained out|not happening)\b/i
const MOVE=/\b(mov(ed|e|ing)|reschedul(ed|e)|chang(ed|e)|switch(ed)?|push(ed)?|now|instead|will be|starts?|start time)\b/i
const SPLIT=/\b(moved to|move to|moving to|moved|rescheduled (to|for)|rescheduled|changed to|switched to|pushed (back )?to|is now|will now be|now (at|on|starts?|be)|now|will be (at|on)|instead|starts? at)\b/i
const DAYS=['sun','mon','tue','wed','thu','fri','sat']
const WEEKDAY=/\b(today|tonight|tomorrow|(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(day|nesday|sday|urday)?)(['’]s)?\b/i

/** A day named in the text: a date, today or tomorrow, or a weekday (the next one, from `from`). */
function dayIn(s:string,today:string,from:string):string|null{
 const d=findDate(' '+s+' ','mdy',today);if(d)return d.date
 const w=s.match(WEEKDAY);if(!w)return null
 const word=w[1].toLowerCase()
 if(word==='today'||word==='tonight')return today
 if(word==='tomorrow')return addDays(today,1)
 const want=DAYS.indexOf(word.slice(0,3)),at=new Date(from+'T12:00:00').getDay()
 return addDays(from,(want-at+7)%7)
}

const words=(s:string)=>s.toLowerCase().match(/[a-z]{3,}/g)??[]

export function readChanges(data:Pick<AppData,'calendarEvents'|'kids'>,profileId:string,text:string,today:string,kidId?:string):ChangeRead{
 const events=data.calendarEvents.filter(e=>e.profileId===profileId&&!e.done&&!e.planFor&&e.date>=today&&e.date<=addDays(today,60)&&(!kidId||peopleOf(e).includes(kidId)))
 const kids=data.kids.filter(k=>k.profileId===profileId)
 const out:Change[]=[],unmatched:string[]=[]
 const sentences=text.split(/\r?\n|(?<=[.!?])\s+/).map(s=>s.trim()).filter(s=>s.length>3).slice(0,60)
 for(const line of sentences){
  const cancel=CANCEL.test(line),move=!cancel&&MOVE.test(line)
  if(!cancel&&!move)continue
  const cut=move?line.search(SPLIT):-1
  const what=cut>0?line.slice(0,cut):line,next=cut>0?line.slice(cut):''
  const day=dayIn(what,today,today)??(cancel?null:dayIn(line,today,today))
  if(!day){unmatched.push(line);continue}
  // Which event: that day, a practice or a game as the line says, its sport or opponent, a time, a kid.
  const low=what.toLowerCase(),said=new Set(words(what))
  const kid=kids.find(k=>said.has(k.name.toLowerCase()))
  const time=findTime(what)?.time
  let found=events.filter(e=>e.date===day||(e.endDate&&e.date<=day&&day<=e.endDate))
  if(kid)found=found.filter(e=>peopleOf(e).includes(kid.id))
  if(/\bpractice|training\b/.test(low))found=found.filter(e=>!isGame(e))
  if(/\b(game|match|vs|@)\b/.test(low))found=found.filter(isGame)
  const named=found.filter(e=>words(e.title).some(w=>said.has(w)&&!['practice','game','match'].includes(w)))
  if(named.length)found=named
  if(time)found=found.filter(e=>e.time===time)
  if(found.length>1){const sports=found.filter(e=>e.kind==='sports');if(sports.length)found=sports}
  if(found.length!==1){unmatched.push(line);continue}
  for(const event of found){
   if(cancel){out.push({kind:'cancel',event,line});continue}
   const to:NonNullable<Change['to']>={}
   const newDay=next?dayIn(next,today,event.date):null
   if(newDay&&newDay!==event.date)to.date=newDay
   const t=findTime(next)
   if(t&&t.time!==event.time){to.time=t.time;if(t.endTime)to.endTime=t.endTime;else if(event.time&&event.endTime){const m=(x:string)=>Number(x.slice(0,2))*60+Number(x.slice(3)),end=Math.min(1439,m(t.time)+m(event.endTime)-m(event.time));to.endTime=String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0')}}
   const p=placeIn(next)??next.match(/\bat ([A-Z][\w'.-]*(?: [A-Z0-9][\w'.-]*){0,3})/)
   const place=p?(p[1]??p[0]).trim():''
   if(place&&place!==event.location)to.place=place
   if(Object.keys(to).length)out.push({kind:'move',event,to,line})
   else unmatched.push(line)
  }
 }
 // The same event once (the last thing said about it wins).
 const seen=new Map<string,Change>();for(const c of out)seen.set(c.event.id,c)
 return {changes:[...seen.values()].sort((a,b)=>(a.event.date+(a.event.time??'')).localeCompare(b.event.date+(b.event.time??''))),unmatched}
}

/** Apply the chosen changes: a cancelled one comes off the calendar, a moved one moves. */
export function applyChanges(data:AppData,changes:Change[]):AppData{
 const gone=new Set(changes.filter(c=>c.kind==='cancel').map(c=>c.event.id)),moved=new Map(changes.filter(c=>c.kind==='move').map(c=>[c.event.id,c.to!]))
 return {...data,calendarEvents:data.calendarEvents.filter(e=>!gone.has(e.id)).map(e=>{const to=moved.get(e.id);if(!to)return e
  return {...e,...(to.date?{date:to.date}:{}),...(to.time?{time:to.time}:{}),...(to.endTime?{endTime:to.endTime}:{}),...(to.place?{location:to.place}:{})}})}
}
