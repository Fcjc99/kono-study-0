import {callAi,aiFail,type AiProvider,type PhotoInput} from './aiProvider'

/** A game schedule read by KONO's AI (components/SportsSetup › Games): a photo or a PDF page of any
 * layout, a list, a grid of dates and times with "1 v 6" in the cells and a key of team numbers, a
 * phone photo of a paper schedule. The AI lists the games, and they come back as plain schedule lines
 * ("4/11/2026 9:00 AM Tigers v Hawks (Field 3)") for the paste box, where they can be checked and fixed,
 * and store/gameSchedule reads them like any pasted schedule. */

export type AiGame={date:string;time:string|null;home:string|null;away:string|null;opponent:string|null;homeOrAway:'home'|'away'|null;place:string|null}

export function gamePrompt(today:string){
 return 'This is a sports schedule for a youth, school or club team or league (a photo, a screenshot or a page of a PDF). '+
  'List every game or match in it. If teams are written as numbers in a grid with a key or roster of team names, use the team names. '+
  'If the schedule says which team is home (for example "the first team listed is home"), follow it. Skip byes, practices and blank slots. '+
  'Today is '+today+'; if a date has no year written, give it as M/D without a year. '+
  'Respond with a single JSON object: {"games": array of {"date": string (M/D or M/D/YYYY), "time": string or null (like "9:00 AM"), '+
  '"home": string or null (the home or first-listed team, when the game is between two named teams), "away": string or null (the other team), '+
  '"opponent": string or null (only for a single team\'s own schedule that just names the opponent), "homeOrAway": "home", "away" or null (for that opponent), '+
  '"place": string or null (the field, court, park or venue)}}. Output ONLY the JSON object.'
}

const text=(v:unknown,max=80)=>typeof v==='string'&&v.trim()?v.replace(/[()\n]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):null

export function parseGames(raw:string):AiGame[]{
 let obj:unknown
 try{obj=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g,''))}catch{aiFail('KONO’s AI answered in a way it couldn’t read. Try again.')}
 const list=(obj as {games?:unknown})?.games
 if(!Array.isArray(list))aiFail('No games were found in that. Try a clearer photo, or paste the schedule.')
 return (list as unknown[]).flatMap((g):AiGame[]=>{
  if(!g||typeof g!=='object')return []
  const x=g as Record<string,unknown>,date=text(x.date,12)
  if(!date||!/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(date))return []
  const home=text(x.home),away=text(x.away),opponent=text(x.opponent)
  if(!(home&&away)&&!opponent)return []
  const time=text(x.time,12)
  return [{date,time:time&&/^\d{1,2}(:\d{2})?\s*([ap]\.?m\.?)?$/i.test(time)?time:null,home,away,opponent,homeOrAway:x.homeOrAway==='home'||x.homeOrAway==='away'?x.homeOrAway:null,place:text(x.place)}]
 }).slice(0,300)
}

/** The games as plain schedule lines the reader understands. */
export const gameLines=(games:AiGame[])=>games.map(g=>[g.date,g.time??'',g.home&&g.away?g.home+' v '+g.away:(g.homeOrAway==='away'?'@ ':'vs ')+g.opponent,g.place?'('+g.place+')':''].filter(Boolean).join(' ')).join('\n')

export async function readGamesWithAi(pictures:PhotoInput[],provider:AiProvider,apiKey:string,today:string):Promise<string>{
 const games:AiGame[]=[]
 for(const picture of pictures)games.push(...parseGames(await callAi(gamePrompt(today),provider,apiKey,picture)))
 if(!games.length)aiFail('No games were found in that. Try a clearer photo, or paste the schedule.')
 return gameLines(games)
}
