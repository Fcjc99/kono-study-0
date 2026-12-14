import type {AppData} from './model'
import {mondayOf} from './studyRhythm'

/** The family jar (Family › Shared): every assignment anyone in the family finishes this week (Monday to
 * Sunday) drops a marble in one shared jar. One total, never who did how many (KONO's promises: no
 * comparing kids), and it starts fresh each Monday with no penalty for an empty week. */
export const JAR_GOAL=15
const localDay=(iso:string)=>{const d=new Date(iso);return Number.isNaN(d.getTime())?'':d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
export function familyJar(data:Pick<AppData,'tasks'>,today:string):{marbles:number;goal:number;full:boolean}{
 const monday=mondayOf(today)
 const marbles=data.tasks.filter(t=>t.done&&t.completedAt&&localDay(t.completedAt)>=monday&&localDay(t.completedAt)<=today).length
 return {marbles,goal:JAR_GOAL,full:marbles>=JAR_GOAL}
}
export const jarLine=(j:{marbles:number;goal:number;full:boolean})=>j.full?'The jar is full! Time to pick a family treat together. 🎉':j.marbles===0?'A fresh jar for a new week. Every finished assignment adds a marble.':(j.goal-j.marbles)+' more marble'+(j.goal-j.marbles===1?'':'s')+' to fill the jar together.'
