import Coin from './Coin'
import type {HeroProps} from './heroTypes'

/** Berry Pop's Today hero: a riso-printed zine page. A huge TODAY in two inks (slightly off register), the date
 * as a sticker, and today's homework stuck on at angles as coloured stickers with tape (the next one first and
 * biggest, done ones get a "done!" star). KONO and the coins sit on a strip at the bottom. */
export default function BerryHero({today,tags,hello,line,pose,onKono,coins,coinLabel,onTown,progress}:HeroProps){
 const d=new Date(today+'T12:00:00')
 const stickers=[...tags.filter(t=>!t.done),...tags.filter(t=>t.done)].slice(0,4)
 return <section className="today-kono today-hero bp-hero" aria-label="KONO">
  <div className="bp-head">
   <p className="bp-big" aria-hidden="true">TO<br/>DAY</p>
   <p className="bp-date"><span>{d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</span>{progress&&progress.due>0&&<b>{progress.done}/{progress.due} done</b>}</p>
  </div>
  <ul className="bp-stickers" aria-label="Due today">
   {stickers.length?stickers.map((t,i)=><li key={t.id} className={'bp-s'+i+(t.done?' is-done':'')}>
    {i===0&&!t.done&&<span className="bp-tape" aria-hidden="true"/>}
    <small>{t.done?'Done':i===0?'Up next':t.time||'Today'}</small><b>{t.title||'Untitled'}</b>
    {t.done&&<span className="bp-star" aria-hidden="true">done!</span>}
   </li>):<li className="bp-s0"><small>Today</small><b>Nothing due. Woo!</b></li>}
  </ul>
  <div className="bp-foot">
   <button type="button" className="today-kono-face" aria-label="Visit KONO’s island" onClick={onKono}><img src={pose} alt="" width={44} height={44}/></button>
   <p><b>{hello}!</b> {line}</p>
   <button type="button" className="today-coins" aria-label={coinLabel} onClick={onTown}><Coin/> {Math.max(0,coins).toLocaleString()}</button>
  </div>
 </section>
}
