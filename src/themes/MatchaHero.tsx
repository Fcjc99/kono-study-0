import Coin from './Coin'
import type {HeroProps} from './heroTypes'

/** A cup of matcha drawn in chalk, steam rising. */
const Cup=()=><svg className="mc-cup" viewBox="0 0 80 64" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
 <path d="M14 30.5c9.6-.6 34.2-.4 44 .2.4 14-8 23-22 23.2S13.4 44.6 14 30.5z"/><path d="M58 33.5c4.4-.3 7.6 1.8 7.4 5.6-.2 4-4 6.2-8.6 6"/>
 <path d="M9 56.5c15 .8 39 .6 54-.3"/><path className="mc-steam" d="M29 24q-5-6 0-11.5t0-10M40 24q-5-6 0-11.5t0-10"/></g></svg>

/** Matcha Café's Today hero: the day as the café's chalkboard menu, in a wooden frame. Each of today's things
 * is a line with dotted leaders out to its time; the next one is chalked in green as today's special, done ones
 * are crossed off. KONO and the coins sit on the shelf below. */
export default function MatchaHero({today,tags,hello,line,pose,onKono,coins,coinLabel,onTown}:HeroProps){
 const d=new Date(today+'T12:00:00')
 const open=tags.filter(t=>!t.done),done=tags.filter(t=>t.done)
 const rows=[...open,...done].slice(0,5)
 return <section className="today-kono today-hero mc-hero" aria-label="KONO">
  <div className="mc-board">
   <h2 className="mc-title">Today’s menu</h2>
   <p className="mc-sub">{d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</p>
   <ul className="mc-rows" aria-label="Due today">
    {rows.length?rows.map((t,i)=><li key={t.id} className={t.done?'is-done':i===0?'is-special':undefined}>
     <span>{t.title||'Untitled'}</span><i aria-hidden="true"/><small>{t.done?'done':i===0?'next':t.time||'today'}</small>
    </li>):<li className="is-empty"><span>Nothing due</span><i aria-hidden="true"/><small>enjoy</small></li>}
   </ul>
   <Cup/>
  </div>
  <div className="mc-shelf">
   <button type="button" className="today-kono-face" aria-label="Visit KONO’s island" onClick={onKono}><img src={pose} alt="" width={44} height={44}/></button>
   <p><b>{hello}.</b> {line}</p>
   <button type="button" className="today-coins" aria-label={coinLabel} onClick={onTown}><Coin/> {Math.max(0,coins).toLocaleString()}</button>
  </div>
 </section>
}
