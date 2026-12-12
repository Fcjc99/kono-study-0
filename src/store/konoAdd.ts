import type {QuickAddGuess} from './quickAdd'
import {classTime} from './classSchedule'

/** Adding by talking to KONO: "soccer practice tuesday at 4" read with quick add's rules (store/quickAdd);
 * KONO says back what it understood, save adds it, edit opens it in the editor. */
export type KonoAdder={subjects:{id:string;name:string}[];people:{id:string;name:string}[];save:(guess:QuickAddGuess)=>void;edit:(text:string)=>void}
export type KonoAdd={summary:string;add:()=>void;edit:()=>void}
/** What KONO says back: "Event: Soccer practice · Leo · Tue, Dec 15 · 4:00 PM". */
export function addSummary(g:QuickAddGuess,people:{id:string;name:string}[]){
 const kind=g.key==='tasks'?'Homework':g.key==='exams'?'Test':g.key==='familyTodos'?'To-do':'Event'
 const who=(g.event?.kidIds??[]).map(id=>people.find(p=>p.id===id)?.name).filter(Boolean).join(' & ')
 const when=g.repeatLabel??(g.dateFound||g.key!=='familyTodos'?new Date(g.due+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):'')
 return [kind+': '+g.title,who,when,g.time?classTime(g.time):'',g.subjectName].filter(Boolean).join(' · ')
}
/** Said as something to add ("add…", "remind me to…", "put … on the calendar"), not a question. */
export const wantsAdd=(said:string)=>/^\s*(hey\s+kono[,!]?\s+)?(please\s+)?(add|put|schedule|remind me|new|create|book)\b/i.test(said)
export const addText=(said:string)=>said.replace(/^\s*(hey\s+kono[,!]?\s+)?(please\s+)?(add|put|schedule|remind me( to| about)?|new|create|book)\s+/i,'').replace(/\s+(to|on|in) (my |the )?(calendar|planner|plan)\b\.?$/i,'').trim()

