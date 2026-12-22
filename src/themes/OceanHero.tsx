import type {HeroProps} from './heroTypes'

/** Ocean Tide's Today hero: a dive from the morning surface to the evening deep. A gauge runs down the side;
 * today's homework sits at its depth in sea-glass bubbles (the next one nearest the surface, done ones sunk to
 * the bottom), and a fish swims past. KONO and the coins sit on the sea floor. */
export default function OceanHero({today,tags,hello,line,pose,onKono,coins,coinLabel,onTown,progress}:HeroProps){
 const d=new Date(today+'T12:00:00')
 const dives=[...tags.filter(t=>!t.done),...tags.filter(t=>t.done)].slice(0,4)
 return <section className="today-kono today-hero ot-hero" aria-label="KONO">
  <div className="ot-surface">
   <p className="ot-date"><strong>{d.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</strong><small>{progress&&progress.due>0?progress.done+' of '+progress.due+' done':'Calm waters'}</small></p>
   <svg className="ot-wave" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12q25-10 50 0t50 0 50 0 50 0 50 0 50 0V24H0z" fill="rgba(255,255,255,.35)"/><path d="M0 15q25-8 50 0t50 0 50 0 50 0 50 0 50 0" fill="none" stroke="#fff" strokeWidth={1.5} opacity={.8}/></svg>
  </div>
  <div className="ot-deep">
   <ol className="ot-dives" aria-label="Due today">
    {dives.length?dives.map((t,i)=><li key={t.id} className={t.done?'is-done':i===0?'is-next':undefined}>
     <span className="ot-mark" aria-hidden="true">{t.done?'done':i===0?'now':t.time||'today'}</span>
     <div><small>{t.done?'Done':i===0?'Up next':t.time||'Today'}</small><b>{t.title||'Untitled'}</b></div>
    </li>):<li><span className="ot-mark" aria-hidden="true">now</span><div><small>Today</small><b>Nothing due</b></div></li>}
   </ol>
   <svg className="ot-fish" viewBox="0 0 60 30" aria-hidden="true"><path d="M4 15q16-14 34 0-18 14-34 0z" fill="#ffd76a"/><path d="M38 15l14-9v18z" fill="#ffb836"/><path d="M16 6q4 9 0 18M23 5q4 10 0 20" stroke="#d98a12" strokeWidth={2} opacity={.5} fill="none"/><circle cx={11} cy={13} r={2} fill="#0e2934"/></svg>
  </div>
  <div className="ot-floor">
   <button type="button" className="today-kono-face" aria-label="Visit KONO’s island" onClick={onKono}><img src={pose} alt="" width={44} height={44}/></button>
   <p><b>{hello}.</b> {line}</p>
   <button type="button" className="today-coins" aria-label={coinLabel} onClick={onTown}><span aria-hidden="true">🪙</span> {Math.max(0,coins).toLocaleString()}</button>
  </div>
 </section>
}
