import Coin from './Coin'
import type {HeroProps} from './heroTypes'

/** Where the cells sit around the centre (the date), in a 300 × 300 comb; up to six of today's things. */
const CELLS:[number,number][]=[[150,40],[245,95],[245,205],[150,260],[55,205],[55,95]]

/** Honey Hive's Today hero: the date in a golden centre cell of a honeycomb, today's homework filling the cells
 * around it in time order (the next one glows, done ones are capped with a check), and a bee drifting over.
 * KONO and the coins sit below, on a strip of comb. */
export default function HoneyHero({today,tags,hello,line,pose,onKono,coins,coinLabel,onTown,progress}:HeroProps){
 const d=new Date(today+'T12:00:00')
 const cells=[...tags.filter(t=>!t.done),...tags.filter(t=>t.done)].slice(0,6)
 return <section className="today-kono today-hero hh-hero" aria-label="KONO">
  <div className="hh-comb">
   <div className="hh-cell hh-centre"><b>{d.getDate()}</b><small>{d.toLocaleDateString(undefined,{weekday:'short',month:'short'})}</small>{progress&&progress.due>0&&<i>{progress.done}/{progress.due} done</i>}</div>
   <ul aria-label="Due today">
    {cells.map((t,i)=><li key={t.id} className={'hh-cell'+(t.done?' is-done':i===0?' is-next':'')} style={{left:(CELLS[i][0]/300*100)+'%',top:(CELLS[i][1]/300*100)+'%'}}>
     <small>{t.done?'Done':i===0?'Up next':t.time||'Today'}</small><b>{t.title||'Untitled'}</b>
    </li>)}
    {CELLS.slice(cells.length).map(([x,y],i)=><li key={'e'+i} className="hh-cell is-empty" aria-hidden="true" style={{left:(x/300*100)+'%',top:(y/300*100)+'%'}}/>)}
   </ul>
   <svg className="hh-bee" viewBox="0 0 60 44" aria-hidden="true"><ellipse cx={22} cy={10} rx={11} ry={7} fill="#fff" opacity={.75} transform="rotate(-20 22 10)"/><ellipse cx={34} cy={11} rx={9} ry={6} fill="#fff" opacity={.6} transform="rotate(15 34 11)"/><ellipse cx={28} cy={26} rx={17} ry={12} fill="#2a1a06"/><path d="M19 15v22M28 14v24M37 15v22" stroke="#ffc53d" strokeWidth={4.5}/><circle cx={45} cy={25} r={7} fill="#2a1a06"/><circle cx={47} cy={23} r={1.8} fill="#fff"/></svg>
  </div>
  <div className="hh-foot">
   <button type="button" className="today-kono-face" aria-label="Visit KONO’s island" onClick={onKono}><img src={pose} alt="" width={44} height={44}/></button>
   <p><b>{hello}.</b> {line}</p>
   <button type="button" className="today-coins" aria-label={coinLabel} onClick={onTown}><Coin/> {Math.max(0,coins).toLocaleString()}</button>
  </div>
 </section>
}
