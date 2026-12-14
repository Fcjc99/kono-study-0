import {familyJar,jarLine} from '../store/familyJar'
import type {AppData} from '../store/model'

/** The family jar: marbles from everything the family finished this week, filling one shared jar. */
export default function FamilyJar({data,today}:{data:Pick<AppData,'tasks'>;today:string}){
 const j=familyJar(data,today),shown=Math.min(j.marbles,j.goal)
 return <section className="family-jar" aria-label="Family jar">
  <div className="family-jar-glass" role="img" aria-label={j.marbles+' of '+j.goal+' marbles'}>
   <i style={{height:Math.round(shown/j.goal*100)+'%'}}/>{Array.from({length:shown},(_,k)=><b key={k} style={{left:(k*37%80+6)+'%',bottom:Math.floor(k/4)*(88/Math.ceil(j.goal/4))+'%'}}/>)}
  </div>
  <div><h3>Family jar <small>{j.marbles}/{j.goal} this week</small></h3><p>{jarLine(j)}</p></div>
 </section>
}
