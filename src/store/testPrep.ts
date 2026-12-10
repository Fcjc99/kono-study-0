import {uid,type AppData,type CalendarEvent,type Exam} from './model'
import {addDays} from './studyScheduler'
import {freeSlots,toClock,toMinutes} from './weekPlan'
import {reviewQueue} from './flashcards'

/** Getting ready for a test (components/TestPrep): short review sessions on the days before it, spaced
 * out (a week, five, three, two days and the day before; sooner tests get every day left), each in free
 * time around classes and events, and each saying what to do with what this class has: make flashcards
 * if there are none, then flashcards, the practice test, and a last look at the cards you missed.
 * Saved as study sessions linked to the test (planFor 'exam:ID', like Plan my week), so planning again
 * replaces the ones still ahead. */

export type PrepStep={kind:'make'|'cards'|'practice'|'notes'|'missed';label:string;setId?:string;deckId?:string}
export type PrepSession={id:string;date:string;start:string;end:string;step:PrepStep;include:boolean}
export type PrepMaterials={sets:AppData['kquizSets'];decks:AppData['flashcardDecks'];notes:number;cardsDue:number}

const OFFSETS=[7,5,3,2,1]
export const prepRef=(exam:Pick<Exam,'id'>)=>'exam:'+exam.id
const daysBetween=(a:string,b:string)=>Math.round((Date.parse(b+'T12:00:00')-Date.parse(a+'T12:00:00'))/864e5)

/** What this test's class has to study from. */
export function prepMaterials(data:AppData,profileId:string,exam:Exam,today:string):PrepMaterials{
 const sets=data.kquizSets.filter(s=>s.profileId===profileId&&(!exam.subjectId||s.subjectId===exam.subjectId))
 const ids=new Set(sets.map(s=>s.flashcardDeckId).filter(Boolean))
 const decks=data.flashcardDecks.filter(d=>d.profileId===profileId&&ids.has(d.id))
 return {sets,decks,notes:data.notes.filter(n=>n.profileId===profileId&&(!exam.subjectId||n.subjectId===exam.subjectId)).length,cardsDue:decks.reduce((n,d)=>n+reviewQueue(d,today).length,0)}
}

/** The days to review on: spaced out before the test, from today. */
export function prepDays(today:string,due:string):string[]{
 const left=daysBetween(today,due)
 if(left<=0)return []
 const days=left<=4?Array.from({length:left},(_,i)=>addDays(today,i)):OFFSETS.map(o=>addDays(due,-o)).filter(d=>d>=today)
 return [...new Set(days)].sort()
}

/** What each session is for, in order: flashcards first made if there are none, the practice test near
 * the end, and the day before a last look at what you missed. */
export function prepSteps(count:number,m:PrepMaterials):PrepStep[]{
 const deck=m.decks[0],withTest=m.sets.find(s=>s.practiceTest?.questions?.length)
 const steps:PrepStep[]=[]
 for(let i=0;i<count;i++){
  const last=i===count-1,nearEnd=i===count-2||(count===1)
  if(i===0&&!deck&&count>1)steps.push({kind:'make',label:m.notes?'Make flashcards from your notes':'Make flashcards: snap your notes or paste them into K-Quiz'})
  else if(last&&count>1)steps.push({kind:'missed',label:deck?'Last look: the cards you missed':'Last look: go over what you still don’t know',...(deck?{deckId:deck.id}:{})})
  else if(nearEnd&&withTest)steps.push({kind:'practice',label:'Practice test: '+withTest.title,setId:withTest.id})
  else if(deck)steps.push({kind:'cards',label:'Flashcards: '+deck.title,deckId:deck.id})
  else steps.push({kind:'notes',label:m.notes?'Go over your notes and quiz yourself':'Go over the chapter and write down what you don’t know'})
 }
 return steps
}

/** The review plan: a session on each review day in its first free time (30 minutes, 45 for a practice
 * test), never on the test day itself. */
export function planPrep(data:AppData,profileId:string,exam:Exam,today:string,nowClock:string):PrepSession[]{
 const days=prepDays(today,exam.due),m=prepMaterials(data,profileId,exam,today)
 if(!days.length)return []
 const slots=freeSlots(data,today,nowClock,undefined,daysBetween(today,exam.due))
 const usable=days.filter(d=>slots.some(s=>s.date===d&&toMinutes(s.end)-toMinutes(s.start)>=30))
 const steps=prepSteps(usable.length,m)
 return usable.map((date,i)=>{
  const minutes=steps[i].kind==='practice'?45:30
  const slot=slots.find(s=>s.date===date&&toMinutes(s.end)-toMinutes(s.start)>=minutes)??slots.find(s=>s.date===date)!
  const start=toMinutes(slot.start),end=Math.min(toMinutes(slot.end),start+minutes)
  return {id:uid('prep'),date,start:toClock(start),end:toClock(end),step:steps[i],include:true}
 })
}

/** Review sessions already planned for this test, still ahead. */
export const plannedPrep=(data:AppData,profileId:string,exam:Exam,today:string)=>data.calendarEvents.filter(e=>e.profileId===profileId&&e.planFor===prepRef(exam)&&!e.done&&e.date>=today).sort((a,b)=>(a.date+(a.time??'')).localeCompare(b.date+(b.time??'')))

/** Save the chosen sessions (replacing ones still ahead for this test). */
export function applyPrep(data:AppData,profileId:string,exam:Exam,sessions:PrepSession[],today:string):AppData{
 const old=new Set(plannedPrep(data,profileId,exam,today).map(e=>e.id))
 const added:CalendarEvent[]=sessions.filter(s=>s.include).map(s=>({id:uid('event'),profileId,date:s.date,time:s.start,endTime:s.end,title:'Review: '+exam.title,kind:'study',notes:s.step.label,planFor:prepRef(exam),...(exam.subjectId?{subjectId:exam.subjectId}:{})}))
 return {...data,calendarEvents:[...data.calendarEvents.filter(e=>!old.has(e.id)),...added]}
}
