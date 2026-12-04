import {eventOnDate,peopleOf,type AppData,type CalendarEvent} from './model'
import {leaveBy} from './leaveBy'

/** Rides (components/RidesToday): every timed event a kid goes to is a ride someone drives. A day's rides
 * with when to leave, who's driving, which still need a driver, and where one driver would have to be in
 * two places at once (two rides starting close together at different places). Nothing new is stored: a
 * ride's driver is the event's own `driver`. */

export type Ride={event:CalendarEvent;kids:string[];start:string;end?:string;leave?:string;driver:string;place:string}
const mins=(t:string)=>{const [h,m]=t.split(':').map(Number);return h*60+m}

export function ridesOn(data:Pick<AppData,'calendarEvents'>,profileId:string,date:string):Ride[]{
 return data.calendarEvents.filter(e=>e.profileId===profileId&&!e.done&&!e.planFor&&!!e.time&&eventOnDate(e,date)&&peopleOf(e).length>0&&e.kind!=='work')
  .map(e=>({event:e,kids:peopleOf(e),start:e.time!,...(e.endTime?{end:e.endTime}:{}),...(leaveBy(e.time,e.travelMinutes)?{leave:leaveBy(e.time,e.travelMinutes)}:{}),driver:(e.driver??'').trim(),place:(e.location??'').trim()}))
  .sort((a,b)=>a.start.localeCompare(b.start))
}

/** Two rides one driver can't both do: at different places, with the same driver (or neither has one
 * yet), they start within `gap` minutes (or the travel time, if longer): two drop-offs; or they end that
 * close: two pickups. */
export type RideClash={a:Ride;b:Ride;leg:'drop-off'|'pickup'}
export function rideClashes(rides:Ride[],gap=30):RideClash[]{
 const out:RideClash[]=[]
 for(let i=0;i<rides.length;i++)for(let j=i+1;j<rides.length;j++){
  const a=rides[i],b=rides[j]
  if(a.event.id===b.event.id)continue
  if(a.place&&b.place&&a.place.toLowerCase()===b.place.toLowerCase())continue
  if(a.driver.toLowerCase()!==b.driver.toLowerCase())continue
  const need=Math.max(gap,b.event.travelMinutes??0,a.event.travelMinutes??0)
  if(Math.abs(mins(b.start)-mins(a.start))<need){out.push({a,b,leg:'drop-off'});continue}
  if(a.end&&b.end&&Math.abs(mins(b.end)-mins(a.end))<need)out.push({a,b,leg:'pickup'})
 }
 return out
}

/** Everyone who has driven before (most recent first), for picking a driver in one tap. */
export function knownDrivers(data:Pick<AppData,'calendarEvents'>,profileId:string,me:string):string[]{
 const seen=new Map<string,string>()
 for(const e of [...data.calendarEvents].filter(e=>e.profileId===profileId&&e.driver?.trim()).sort((a,b)=>b.date.localeCompare(a.date))){const d=e.driver!.trim();if(!seen.has(d.toLowerCase()))seen.set(d.toLowerCase(),d)}
 return [...seen.values()].filter(d=>d.toLowerCase()!==me.toLowerCase()).slice(0,6)
}

/** The same ride on its other dates from this one on (a weekly practice), for "every week". */
export const seriesFrom=(data:Pick<AppData,'calendarEvents'>,event:CalendarEvent)=>event.recurringId?data.calendarEvents.filter(e=>e.recurringId===event.recurringId&&e.date>=event.date).map(e=>e.id):[event.id]

const clock=(t:string)=>{const [h,m]=t.split(':').map(Number);return (h%12||12)+(m?':'+String(m).padStart(2,'0'):'')+(h<12?' AM':' PM')}
/** A message asking someone to drive, ready to send by text. */
export function askText(ride:Ride,kidNames:string,from:string){
 const day=new Date(ride.event.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})
 return 'Hi! Could you take '+kidNames+' to '+ride.event.title+' on '+day+' at '+clock(ride.start)+(ride.place?' ('+ride.place+')':'')+'? Thank you!'+(from?' — '+from:'')
}
