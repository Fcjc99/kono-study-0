import {matchOutcome,peopleOf,type AppData,type CalendarEvent} from './model'

/** A kid's teams (components/KidTeams, on the Family page): their sports practices and games grouped by
 * sport ("Soccer vs Hawks" and "Soccer practice" are both Soccer), each with the next game, the next
 * practice, how many games are left and the season record. Nothing new is stored. */

export type Team={sport:string;nextGame?:CalendarEvent;nextPractice?:CalendarEvent;gamesLeft:number;record:{win:number;loss:number;tie:number};places:string[]}

const GENERIC=/^(practice|practices|training|game|games|match|matches|scrimmage|tournament|meet|vs\.?|v\.?|@|team|the)$/i
/** A game, not a practice: "Soccer vs Hawks", "@ Wildcats", "Basketball game", a tournament. */
export const isGame=(e:Pick<CalendarEvent,'title'>)=>/ (vs\.?|v\.?|@) |^(vs\.?|@) |\b(game|match|scrimmage|tournament|meet)\b/i.test(e.title)
/** The sport an event is for: the first word of its title, unless that's a word like "Practice". */
export function sportOf(title:string){
 const first=title.trim().split(/\s+/)[0]?.replace(/[^\p{L}-]/gu,'')??''
 return !first||GENERIC.test(first)?'Team':first[0].toUpperCase()+first.slice(1).toLowerCase()
}

export function teamsOf(data:Pick<AppData,'calendarEvents'>,profileId:string,kidId:string,today:string):Team[]{
 const mine=data.calendarEvents.filter(e=>e.profileId===profileId&&e.kind==='sports'&&peopleOf(e).includes(kidId))
 const by=new Map<string,CalendarEvent[]>()
 for(const e of mine){const s=sportOf(e.title);by.set(s,[...(by.get(s)??[]),e])}
 const soon=(list:CalendarEvent[])=>list.filter(e=>!e.done&&e.date>=today).sort((a,b)=>(a.date+(a.time??'')).localeCompare(b.date+(b.time??'')))[0]
 return [...by.entries()].map(([sport,list])=>{
  const games=list.filter(isGame),record={win:0,loss:0,tie:0}
  for(const g of games)if(g.result)record[matchOutcome(g.result)]++
  return {sport,nextGame:soon(games),nextPractice:soon(list.filter(e=>!isGame(e))),gamesLeft:games.filter(g=>g.date>=today&&!g.done).length,record,places:[...new Set(list.map(e=>e.location?.trim()).filter(Boolean) as string[])].slice(0,4)}
 }).filter(t=>t.nextGame||t.nextPractice||t.record.win+t.record.loss+t.record.tie>0)
  .sort((a,b)=>((a.nextGame??a.nextPractice)?.date??'9').localeCompare((b.nextGame??b.nextPractice)?.date??'9'))
}
