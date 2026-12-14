import type {Task} from '../store/model'

// A quick "how much of tonight's/today's work is done" readout — assignments only (exams already get
// their own countdown/reminders, and appointments aren't something you "complete"). A ring fills as work
// is checked off; Today also shows the study rhythm (days this week, out of a goal with rest days built in)
// and the week's assignments. Always renders (with a "nothing due" caption
// at zero) so the feature reads as present, not silently missing.
export default function AssignmentProgress({tasks,date,label,rhythm,week}:{tasks:Task[];date:string;label:string;rhythm?:{thisWeek:number;target:number};week?:{done:number;total:number}}){
 const due=tasks.filter(t=>t.due===date)
 const completed=due.filter(t=>t.done).length
 const all=due.length>0&&completed===due.length
 // Nothing due and nothing to cheer: the day's own empty line says it (no second "No assignments due").
 if(!due.length&&!rhythm?.thisWeek&&!week?.total)return null
 return <div className={'assignment-progress'+(all?' is-all-done':'')} role="group" aria-label={label+' assignment progress'}>
  {due.length>0&&<svg className="assignment-ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" pathLength={100}/>{completed>0&&<circle className="is-done" cx="18" cy="18" r="15" pathLength={100} strokeDasharray={completed/due.length*100+' 100'}/>}{all&&<text x="18" y="22.5" textAnchor="middle">✓</text>}</svg>}
  <small>{due.length>0?completed+'/'+due.length+' assignment'+(due.length===1?'':'s')+' completed':'No assignments due'}</small>
  {(!!rhythm?.thisWeek||!!week?.total)&&<span className="assignment-progress-extra">{!!rhythm?.thisWeek&&<span title={'Days you studied this week. The goal is '+rhythm.target+', so rest days are part of the plan.'}>📅 {Math.min(rhythm.thisWeek,7)}/{rhythm.target} days{rhythm.thisWeek>=rhythm.target?' ✓':''}</span>}{!!week?.total&&<span title="Assignments due this week">{week.done}/{week.total} this week</span>}</span>}
 </div>
}
